import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAllFlattenedFolders,
  buildFlattenedFolderVideos,
  buildLayeredFolderContents,
  formatSeasonEpisodeLabel,
  groupMediaIntoSeries,
  parseSeriesInfo,
  sortMediaItems,
} from './libraryEngine';
import { parseSubtitleText, getActiveSubtitleCue } from './subtitleParser';
import { clampPanOffset, clampZoom } from './zoomPan';
import type { MediaItem } from '../types/media';

function makeItem(overrides: Partial<MediaItem>): MediaItem {
  return {
    id: overrides.id || 'id1',
    title: overrides.title || 'Sample',
    filename: overrides.filename || 'Sample.mp4',
    folderPath: overrides.folderPath || ['Downloads'],
    duration: overrides.duration ?? 60,
    sizeBytes: overrides.sizeBytes ?? 1000,
    addedAt: overrides.addedAt ?? 1000,
    resolution: '720p',
    mimeType: 'video/mp4',
    src: '/samples/solo_leveling_ep01.mp4',
    lastPosition: overrides.lastPosition ?? 0,
    isPrivate: false,
    customSeriesName: overrides.customSeriesName,
    bookmarks: [],
    subtitles: [],
    sourceOrigin: 'builtin',
  };
}

test('parseSeriesInfo groups SxxExx, Ep formats, and rejects standalone clips', () => {
  const s1 = parseSeriesInfo('[SubsPlease] Solo Leveling S01E02 (1080p HEVC).mp4');
  assert.equal(s1.hasExplicitEpisode, true);
  assert.equal(s1.seriesName, 'Solo Leveling');
  assert.equal(s1.season, 1);
  assert.equal(s1.episode, 2);

  const s2 = parseSeriesInfo('attack_on_titan_ep_09_1080p.mkv');
  assert.equal(s2.hasExplicitEpisode, true);
  assert.equal(s2.seriesName, 'Attack On Titan');
  assert.equal(s2.episode, 9);

  const standalone = parseSeriesInfo('Cyber Drift 4K Showreel.mp4');
  assert.equal(standalone.hasExplicitEpisode, false);
  assert.equal(standalone.seriesName, null);
});

test('groupMediaIntoSeries clusters matching series and isolates unmatched into Other Videos', () => {
  const items = [
    makeItem({ id: 'a', title: 'Solo Leveling E02', filename: 'Solo Leveling S01E02.mp4', addedAt: 200 }),
    makeItem({ id: 'b', title: 'Solo Leveling E01', filename: 'Solo Leveling S01E01.mp4', addedAt: 100 }),
    makeItem({ id: 'c', title: 'Cyber Drift', filename: 'Cyber Drift 4K.mp4', addedAt: 300 }),
    makeItem({ id: 'd', title: 'Synthwave Live', filename: 'Emerald Synthwave.mp4', addedAt: 400 }),
  ];

  const groups = groupMediaIntoSeries(
    items,
    { field: 'name', direction: 'asc' },
    { field: 'episode', direction: 'asc' }
  );

  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, 'Solo Leveling');
  assert.equal(groups[0].items.map((i) => i.id).join(','), 'b,a');
  assert.equal(groups[1].name, 'Other Videos');
  assert.equal(groups[1].isOtherBucket, true);
  assert.equal(groups[1].items.length, 2);
});

test('Layered vs All flattened folder modes resolve nested subfolders properly', () => {
  const items = [
    makeItem({ id: '1', title: 'SL1', folderPath: ['Downloads', 'Anime', 'Action'] }),
    makeItem({ id: '2', title: 'AOT1', folderPath: ['Downloads', 'Anime', 'Sci-Fi'] }),
    makeItem({ id: '3', title: 'Movie1', folderPath: ['Downloads', 'Movies'] }),
  ];

  // Layer 0 -> Downloads
  const rootLayer = buildLayeredFolderContents(
    items,
    [],
    { field: 'name', direction: 'asc' },
    { field: 'name', direction: 'asc' }
  );
  assert.equal(rootLayer.folders.length, 1);
  assert.equal(rootLayer.folders[0].name, 'Downloads');
  assert.equal(rootLayer.folders[0].itemCount, 3);

  // Inside Downloads -> Anime + Movies
  const downloadsLayer = buildLayeredFolderContents(
    items,
    ['Downloads'],
    { field: 'name', direction: 'asc' },
    { field: 'name', direction: 'asc' }
  );
  assert.equal(downloadsLayer.folders.map((f) => f.name).join(','), 'Anime,Movies');

  // Inside Anime -> Action + Sci-Fi
  const animeLayer = buildLayeredFolderContents(
    items,
    ['Downloads', 'Anime'],
    { field: 'name', direction: 'asc' },
    { field: 'name', direction: 'asc' }
  );
  assert.equal(animeLayer.folders.map((f) => f.name).join(','), 'Action,Sci-Fi');

  // All Flattened folders -> Action, Movies, Sci-Fi
  const allFolders = buildAllFlattenedFolders(items, { field: 'name', direction: 'asc' });
  assert.equal(allFolders.length, 3);
  assert.equal(allFolders.map((f) => f.name).join(','), 'Action,Movies,Sci-Fi');

  // Flattened videos inside Anime -> both SL1 and AOT1 in one flat folder
  const flatAnimeVideos = buildFlattenedFolderVideos(
    items,
    ['Downloads', 'Anime'],
    { field: 'name', direction: 'asc' }
  );
  assert.equal(flatAnimeVideos.length, 2);
});

test('sortMediaItems sorts independently by size, duration, and progress', () => {
  const items = [
    makeItem({ id: 's', title: 'Small', sizeBytes: 100, duration: 30, lastPosition: 15 }),
    makeItem({ id: 'l', title: 'Large', sizeBytes: 900, duration: 100, lastPosition: 10 }),
  ];

  assert.equal(sortMediaItems(items, { field: 'size', direction: 'desc' })[0].id, 'l');
  assert.equal(sortMediaItems(items, { field: 'progress', direction: 'desc' })[0].id, 's');
});

test('subtitleParser parses SRT/VTT and honors sync offset', () => {
  const srt = `1\n00:00:01,000 --> 00:00:04,000\nArise, Shadow Monarch.\n\n2\n00:00:05,000 --> 00:00:08,000\nGate unlocked.`;
  const cues = parseSubtitleText(srt);
  assert.equal(cues.length, 2);
  assert.equal(getActiveSubtitleCue(cues, 2.0, 0)?.text, 'Arise, Shadow Monarch.');
  assert.equal(getActiveSubtitleCue(cues, 3.0, 1.5)?.text, 'Arise, Shadow Monarch.');
  assert.equal(getActiveSubtitleCue(cues, 4.5, 0), null);
});

test('zoomPan clamps zoom and pan boundaries cleanly', () => {
  assert.equal(clampZoom(0.4), 1.0);
  assert.equal(clampZoom(7.5), 4.0);
  assert.deepEqual(clampPanOffset({ x: 100, y: 100 }, 1.0, { width: 400, height: 300 }), { x: 0, y: 0 });
  const clamped = clampPanOffset({ x: 999, y: -999 }, 2.0, { width: 400, height: 300 });
  assert.deepEqual(clamped, { x: 200, y: -150 });
});

test('groupMediaIntoSeries honors customSeriesName assignment and formatSeasonEpisodeLabel', () => {
  const items = [
    makeItem({
      id: 'm1',
      title: 'Bonus Clip',
      filename: 'Bonus_Clip.mp4',
      customSeriesName: 'Solo Leveling',
    }),
    makeItem({
      id: 'm2',
      title: 'Solo Leveling S01E01',
      filename: 'Solo Leveling S01E01.mp4',
    }),
  ];
  const groups = groupMediaIntoSeries(
    items,
    { field: 'name', direction: 'asc' },
    { field: 'episode', direction: 'asc' }
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].name, 'Solo Leveling');
  assert.equal(groups[0].items.length, 2);
  assert.equal(formatSeasonEpisodeLabel(items[1]), 'Solo Leveling · S01E01');
  assert.equal(formatSeasonEpisodeLabel(items[0]), 'Solo Leveling');
});
