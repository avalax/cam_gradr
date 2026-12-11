import { labToSrgb } from '../src/color/lab';
import { dummyLab } from '../src/test-support/dummy-reference';
import { cameraCode } from '../src/test-support/synthetic-camera';

import type { AppPage } from './support/app-page';
import { expect, test } from './support/fixtures';
import { colorPatchCenter } from './support/synthetic-cards';

// Acceptance test of the user stories:
// "As a user I see how much better the colors of the camera become with the computed correction."
// "As a user I see in the preview how the color correction changes the camera image."
// The hints, the side column, the choice of the renderer, the keys of the look list and the texts of
// the labels are covered by the component tests; here the real pipeline from the camera to the
// correction and the pixels the graphics card or the software rendering really draws count.

const TOLERANCE = 7;
// Image center: to the left of it (x < 640) the original is shown with the divider at 50 %, to
// the right the corrected image.
const LEFT_PATCH = '6A';
const RIGHT_PATCH = '5H';

// The interface shows numbers with a decimal comma, as is usual in Germany.
function parseGerman(text: string): number {
  return Number(text.replace(',', '.'));
}

function codes(code: readonly number[]): number[] {
  return code.map((value) => Math.round(value * 255));
}

// A made-up look LUT that inverts every channel (2³, R fastest).
const INVERT_CUBE = [
  'LUT_3D_SIZE 2',
  '1 1 1',
  '0 1 1',
  '1 0 1',
  '0 0 1',
  '1 1 0',
  '0 1 0',
  '1 0 0',
  '0 0 0',
].join('\n');

function inverted(code: readonly number[]): number[] {
  return code.map((value) => Math.round((1 - value) * 255));
}

// Waits until the preview shows the expected colors at a patch.
async function expectPatch(app: AppPage, id: string, expected: readonly number[]): Promise<void> {
  const { x, y } = colorPatchCenter(id);
  await app.expectPreviewColor(x, y, expected, TOLERANCE);
}

// The original on the left, the corrected image on the right of the divider at 50 %.
async function expectSplitImage(app: AppPage): Promise<void> {
  await expectPatch(app, LEFT_PATCH, codes(cameraCode(dummyLab(LEFT_PATCH))));
  await expectPatch(app, RIGHT_PATCH, codes(labToSrgb(dummyLab(RIGHT_PATCH))));
}

test.describe('Preview', () => {
  test('The preview corrects the image of the color cards, the live image and a new still', async ({
    app,
  }, testInfo) => {
    // A long journey (gray and color cards, calculation, then the preview in software rendering):
    // with all tests in parallel on a busy machine the calculation alone can need most of the usual
    // time limit.
    test.slow();
    // The original visibly deviates from the target, otherwise the test would not be meaningful.
    const original = codes(cameraCode(dummyLab(RIGHT_PATCH)));
    const target = codes(labToSrgb(dummyLab(RIGHT_PATCH)));
    const largest = Math.max(
      ...original.map((value, index) => Math.abs(value - (target[index] ?? 0))),
    );
    expect(largest).toBeGreaterThan(2 * TOLERANCE);

    await app.computeColorModel();
    // The calculation clearly improves the colors of the cards.
    await app.showReport();
    const before = parseGerman(await app.page.getByTestId('mean-before').innerText());
    const after = parseGerman(await app.page.getByTestId('mean-after').innerText());
    expect(before).toBeGreaterThan(4);
    expect(after).toBeLessThan(1.5);
    expect(after).toBeLessThan(before / 3);
    await app.hideReport();

    // With the camera off the preview shows the image of the color measurement.
    await app.openTab('Vorschau');
    await expectSplitImage(app);

    // An entry of the largest deviations opens the loupe of its patch over the image, left of the
    // column, which clips its own content.
    await app.page.locator('[data-worst]').first().hover();
    const loupe = await app.page.getByTestId('patch-loupe').boundingBox();
    const column = await app.page.getByTestId('preview-side').boundingBox();
    expect((loupe?.x ?? 0) + (loupe?.width ?? 0)).toBeLessThanOrEqual(column?.x ?? 0);
    expect(loupe?.width).toBeGreaterThan(200);
    await app.page.mouse.move(0, 0);
    await expect(app.page.getByTestId('patch-loupe')).toBeHidden();

    // The frame around the tabs keeps the height of the preview on every tab: the card tabs keep the
    // room of its look bar free under their image, the export copies the preview. Also at the
    // narrowest window with columns side by side, where the look bar takes two lines under the short
    // image and the export has little room.
    await app.expectEqualFrames();
    const viewport = app.page.viewportSize();
    await app.page.setViewportSize({ width: 1024, height: 1100 });
    await app.expectEqualFrames();
    await app.page.setViewportSize(viewport ?? { width: 1280, height: 1100 });

    await app.startCamera();
    // On some machines Firefox runs without WebGL2 and then uses the software rendering.
    const allowedByBrowser: Record<string, string[]> = {
      chrome: ['webgl2'],
      firefox: ['webgl2', 'cpu'],
    };
    expect(allowedByBrowser[testInfo.project.name] ?? []).toContain(await app.previewRenderer());
    await expectSplitImage(app);

    // A still taken in the preview is drawn again when the divider moves.
    await app.captureStill();
    await expectSplitImage(app);
    await app.page.getByTestId('wipe').focus();
    await app.page.keyboard.press('Home');
    await expectPatch(app, LEFT_PATCH, codes(labToSrgb(dummyLab(LEFT_PATCH))));
    await app.page.keyboard.press('End');
    await expectPatch(app, RIGHT_PATCH, codes(cameraCode(dummyLab(RIGHT_PATCH))));

    // A look LUT over the correction, imported by the picker, which is the import button while there
    // is none: with the divider on the left the whole image shows it, at half strength the inversion
    // meets in the middle.
    await app.page.keyboard.press('Home');
    const picker = app.page.getByTestId('look-select');
    const chooser = app.page.waitForEvent('filechooser');
    await picker.click();
    const dialog = await chooser;
    await dialog.setFiles({
      name: 'Invert.cube',
      mimeType: 'text/plain',
      buffer: Buffer.from(INVERT_CUBE),
    });
    await expect(picker).toHaveText('Invert');
    await expectPatch(app, RIGHT_PATCH, inverted(labToSrgb(dummyLab(RIGHT_PATCH))));
    await app.page.getByTestId('look-strength').fill('50');
    await expectPatch(app, RIGHT_PATCH, [128, 128, 128]);

    // With the divider on the right a click on its label shows the correction without the look: the
    // second LUT of the left side.
    await app.page.getByTestId('wipe').focus();
    await app.page.keyboard.press('End');
    await app.page.getByTestId('labels-left').click();
    await expectPatch(app, RIGHT_PATCH, codes(labToSrgb(dummyLab(RIGHT_PATCH))));
  });
});
