import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { playWallet, sentMessages } from './playedWallet.ts';

const BREAKUP = { title: 'You\'re a jerk, Thom', start: 24, end: 44, shape: 'vertical', focus: 0.3, why: 'A whole breakup in twenty seconds.' };
const PASSION = { title: 'She is your passion', start: 235, end: 248, why: 'A pep talk to a robot.' };

test('the AI reads, looks, marks, and exports only after a yes', async ({ page }, info) => {
  await playWallet(page, [
    // A small model sends this flag on tools that only read. It must not hold the script behind a card.
    { calls: [{ name: 'read_script', arguments: { aiconnect_changes_data: true } }] },
    { calls: [{ name: 'look_at_frames', arguments: { times: [40, 25] } }] },
    { calls: [{ name: 'mark_clips', arguments: { clips: [BREAKUP, PASSION] } }] },
    { text: 'I marked two. Post the breakup first, at 0:22: it is a full story on its own.' },
    { calls: [{ name: 'export_clips', arguments: { ids: ['c1'], captions: true } }] },
    { text: 'The breakup is in your downloads.' },
  ]);
  await page.goto('/');
  const field = page.locator('.editor textarea');
  await field.fill('Find two moments');
  await field.press('Enter');
  await expect(page.locator('.editor')).toContainText('Post the breakup first');

  await expect(page.locator('.clip')).toHaveCount(2);
  // 24 falls inside the first line, which starts at 23.
  await expect(page.locator('.clip').first()).toContainText('0:22 to 0:45');
  await expect(page.locator('.line[data-marked]').first()).toContainText('You\'re a jerk, Thom.');
  await page.getByRole('button', { name: 'Play You\'re a jerk, Thom', exact: true }).click();
  const left = () => page.locator('.crop').evaluate((crop: HTMLElement) => parseFloat(crop.style.left));
  const before = await left();
  await page.getByRole('slider', { name: 'Crop' }).press('End');
  expect(await left()).toBeGreaterThan(before);
  const looked = (await sentMessages(page, 2)).at(-1)!.content;
  expect(Array.isArray(looked) && looked.filter((part) => part.type === 'image')).toHaveLength(2);
  await page.screenshot({ path: info.outputPath('marked.png') });

  await field.fill('Export the breakup');
  await field.press('Enter');
  const approve = page.getByRole('button', { name: 'Approve', exact: true });
  await expect(approve).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('approval.png') });
  const downloading = page.waitForEvent('download');
  await approve.click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('you-re-a-jerk-thom.mp4');
  await file.saveAs(info.outputPath('clip.mp4'));
  const probed = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json',
    info.outputPath('clip.mp4')], { encoding: 'utf8' }));
  const video = probed.streams.find((stream: { codec_type: string }) => stream.codec_type === 'video');
  expect([video.codec_name, video.width, video.height]).toEqual(['h264', 720, 1282]);
  expect(probed.streams.some((stream: { codec_type: string }) => stream.codec_type === 'audio')).toBe(true);
  expect(Number(probed.format.duration)).toBeCloseTo(22.4, 0);
  await expect(page.locator('.editor')).toContainText('in your downloads');
});

test('a declined removal leaves the clip, and the clips survive a reload', async ({ page }) => {
  await playWallet(page, [
    { calls: [{ name: 'mark_clips', arguments: { clips: [PASSION] } }] },
    { text: 'Marked.' },
    { calls: [{ name: 'remove_clips', arguments: { ids: ['c1'] } }] },
    { text: 'I left it.' },
  ]);
  await page.goto('/');
  const field = page.locator('.editor textarea');
  await field.fill('Mark the pep talk');
  await field.press('Enter');
  await expect(page.locator('.clip')).toHaveCount(1);
  await field.fill('Remove it');
  await field.press('Enter');
  const decline = page.getByRole('button', { name: 'Decline' });
  await expect(decline).toBeVisible();
  await page.waitForTimeout(700);
  await decline.click();
  await expect(page.locator('.editor')).toContainText('I left it.');
  await page.reload();
  await expect(page.locator('.clip')).toContainText('She is your passion');
});

test('the page cuts a clip by hand with no AI connected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /You're a jerk, Thom\./ }).click();
  await page.getByRole('button', { name: /I just want to be awesome in space/ }).first().click({ modifiers: ['Shift'] });
  await page.getByRole('button', { name: 'Mark 3 lines' }).click();
  await expect(page.locator('.clip')).toContainText('0:22 to 0:30');
  // The clip plays from its start and stops at its end.
  await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.paused && video.currentTime),
    { timeout: 15_000 }).toBeCloseTo(30.7, 1);
  await page.getByRole('button', { name: 'Remove You\'re a jerk, Thom.' }).click();
  await expect(page.locator('.clip')).toHaveCount(0);
});

test('opens the visitor\'s own video, with and without a script, and says why when it cannot', async ({ page }) => {
  await page.goto('/');
  const picker = page.getByLabel('Your film');
  await picker.setInputFiles(['public/film/tears-of-steel.mp4', 'public/film/tears-of-steel.srt']);
  await expect(page.locator('.top')).toContainText('tears-of-steel');
  await expect(page.locator('.line').first()).toContainText('You\'re a jerk, Thom.');
  await picker.setInputFiles('public/film/tears-of-steel.mp4');
  await expect(page.locator('.script')).toContainText('No script for this film');
  await picker.setInputFiles('package.json');
  await expect(page.getByRole('alert')).toContainText('cannot read that video');
  await page.getByRole('button', { name: 'Back to the sample' }).click();
  await expect(page.locator('.top')).toContainText('Tears of Steel');
});

test('a visitor can choose their own AI from the start', async ({ page }) => {
  await page.goto('/');
  await page.locator('.top').getByRole('button', { name: 'Connect your AI' }).click();
  await expect(page.getByRole('dialog')).toContainText('Sign in with OpenRouter');
});
