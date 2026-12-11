import { readFileSync } from 'node:fs';

import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { dummyReferenceJson } from '../../src/test-support/dummy-reference';

import { setScene, showColorScene } from './camera-stub';

// Page object of the app: wraps operating and reading the interface for the acceptance tests.
export class AppPage {
  // The camera or still image of a card tab, without the band above it.
  readonly image: Locator;
  readonly scale: Locator;
  readonly details: Locator;

  constructor(readonly page: Page) {
    this.image = page.getByTestId('stage-image');
    this.scale = page.getByTestId('measure-field');
    this.details = page.getByTestId('measure-details');
  }

  // Hovers over the measuring field and checks that its details find the light normal.
  async expectNormalLight(): Promise<void> {
    await this.scale.hover();
    await expect(this.details).toBeVisible();
    await expect(this.details).toContainText('Keine Änderung nötig');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  button(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name });
  }

  get cameraSwitch(): Locator {
    return this.page.getByTestId('camera-toggle');
  }

  // Turns the camera on with the switch next to the tabs and waits for the live image.
  async startCamera(): Promise<void> {
    await this.cameraSwitch.click();
    await expect(this.cameraSwitch).toHaveAttribute('aria-checked', 'true');
    await expect(this.cameraSwitch).toHaveAttribute('data-status', 'live');
  }

  // Turns the camera on in a card tab. The app may find the cards, capture and switch the camera off
  // again within about a second, so either counts: the camera runs, or the corners are already set.
  async startSearch(): Promise<void> {
    await this.cameraSwitch.click();
    const running = this.page.locator('[data-testid="camera-toggle"][aria-checked="true"]');
    await expect(running.or(this.page.locator('svg circle')).first()).toBeAttached();
  }

  // Turn the camera on and open the "Graukarten" tab; the app detects the cards and captures by
  // itself.
  async startGrayStage(): Promise<void> {
    await this.startSearch();
    await this.openTab('Graukarten');
  }

  async openTab(name: 'Graukarten' | 'Farbkarten' | 'Vorschau' | 'Export'): Promise<void> {
    await this.page.getByRole('tab', { name, exact: true }).click();
    await expect(this.page.getByRole('tab', { name, exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }

  // Height of the content area of the open tab, in whole pixels.
  async panelHeight(): Promise<number> {
    const box = await this.page.getByRole('tabpanel').boundingBox();
    return Math.round(box?.height ?? 0);
  }

  // The frame around the tabs is equally high on every tab, within a pixel; the preview ends open.
  async expectEqualFrames(): Promise<void> {
    await this.openTab('Vorschau');
    const frame = await this.panelHeight();
    for (const tab of ['Graukarten', 'Farbkarten', 'Export', 'Vorschau'] as const) {
      await this.openTab(tab);
      expect(Math.abs((await this.panelHeight()) - frame), tab).toBeLessThanOrEqual(1);
    }
  }

  // How far the page reaches below the window (0 or less: it fits).
  async pageOverflow(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  }

  // How far the page reaches beyond the right edge of the window (0 or less: it fits).
  async pageOverflowRight(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  // Opens the preview and turns the camera on if it is off, so that there is a live image.
  async openPreviewWithImage(): Promise<void> {
    await this.openTab('Vorschau');
    if ((await this.cameraSwitch.getAttribute('aria-checked')) !== 'true') {
      await this.startCamera();
    }
  }

  // Waits for the still image. In the card tabs the app captures it by itself as soon as it detects
  // the cards; only the preview has the button.
  async captureStill(): Promise<void> {
    const manual = this.button(/Standbild aufnehmen/);
    if ((await manual.count()) > 0) {
      await manual.click();
    }
    // After the capture (automatic or via the button in the preview) the app turns the camera off.
    await expect(this.cameraSwitch).toHaveAttribute('aria-checked', 'false', { timeout: 20_000 });
  }

  // Shows the result of the color correction: it appears as a popup when hovering the label in the
  // wipe.
  async showReport(): Promise<void> {
    await this.page.getByTestId('color-wipe-result').hover();
    await expect(this.page.getByTestId('report')).toBeVisible();
  }

  // Moves the mouse away so that the popup disappears and no longer covers anything.
  async hideReport(): Promise<void> {
    await this.page.mouse.move(0, 0);
    await expect(this.page.getByTestId('report')).toBeHidden();
  }

  // Holds the color cards in front of the running camera (after step 1).
  async showColorCards(): Promise<void> {
    await showColorScene(this.page);
  }

  // Gray cards complete: camera on, cards are detected and captured, then on to the color cards.
  async completeStepOne(): Promise<void> {
    await this.open();
    await this.startGrayStage();
    await this.captureStill();
    await this.expectCorners();
    await this.expectNormalLight();
    await this.openTab('Farbkarten');
    await expect(this.page.getByText('Hier entsteht die Farbkorrektur')).toBeVisible();
  }

  // All the way to the computed color correction: gray cards, reference values, color cards,
  // calculation.
  async computeColorModel(): Promise<void> {
    await this.completeStepOne();
    await this.importReference(dummyReferenceJson());
    await expect(this.page.getByTestId('reference-saved')).toBeVisible();
    await this.closeSettings();
    await this.captureColorCards();
    await expect(this.page.getByTestId('report')).toBeAttached();
  }

  // Clicks a button that downloads a file and returns the file name and content.
  async download(trigger: Locator): Promise<{ fileName: string; text: string }> {
    const [download] = await Promise.all([this.page.waitForEvent('download'), trigger.click()]);
    return {
      fileName: download.suggestedFilename(),
      text: readFileSync(await download.path(), 'utf8'),
    };
  }

  // Loads a project file via the Export tab.
  async loadProject(text: string, name: string): Promise<void> {
    await this.openTab('Export');
    await this.page.getByTestId('project-file').setInputFiles({
      name,
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
  }

  // Reads one pixel (RGB 0..255) of the preview; the WebGL content is copied into a 2D canvas for
  // this.
  async previewPixel(x: number, y: number): Promise<[number, number, number]> {
    return this.page.evaluate(
      ([px = 0, py = 0]) => {
        const source = document.querySelector<HTMLCanvasElement>('[data-testid="preview-canvas"]');
        if (source === null) {
          throw new Error('The preview is missing.');
        }
        // The coordinates refer to the camera image (1280 pixels wide); the software rendering
        // draws smaller and is converted accordingly.
        const scale = source.width / 1280;
        const copy = document.createElement('canvas');
        copy.width = source.width;
        copy.height = source.height;
        const context = copy.getContext('2d', { willReadFrequently: true });
        if (context === null) {
          throw new Error('No 2D context.');
        }
        context.drawImage(source, 0, 0);
        const data = context.getImageData(
          Math.round(px * scale),
          Math.round(py * scale),
          1,
          1,
        ).data;
        return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0] as [number, number, number];
      },
      [x, y],
    );
  }

  // What the preview draws with: 'webgl2' (graphics card) or 'cpu' (software rendering).
  async previewRenderer(): Promise<string | null> {
    return this.page.getByTestId('preview-canvas').getAttribute('data-renderer');
  }

  // Waits until the preview shows the expected color at the position; on failure the message names
  // the actual deviation and the rendering mode.
  async expectPreviewColor(
    x: number,
    y: number,
    expected: readonly number[],
    tolerance: number,
  ): Promise<void> {
    let last = 'no pixel read yet';
    try {
      await expect
        .poll(async () => {
          const pixel = await this.previewPixel(x, y);
          const deviation = Math.max(
            ...expected.map((value, index) => Math.abs((pixel[index] ?? 0) - value)),
          );
          last = `Pixel ${pixel.join(',')}, expected ${expected.join(',')}, renderer ${String(await this.previewRenderer())}`;
          return deviation;
        })
        .toBeLessThanOrEqual(tolerance);
    } catch (error) {
      throw new Error(`${(error as Error).message}\n${last}`, { cause: error });
    }
  }

  // Opens the gear menu if it is still closed and expands its section of the reference values (the
  // sections are an accordion, only one is open at a time).
  async openReferenceSettings(): Promise<void> {
    const panel = this.page.getByTestId('settings-panel');
    if (!(await panel.isVisible())) {
      await this.page.getByTestId('settings-button').click();
    }
    await expect(panel).toBeVisible();
    const header = this.page.getByTestId('section-reference');
    if ((await header.getAttribute('aria-expanded')) !== 'true') {
      await header.click();
    }
    await expect(header).toHaveAttribute('aria-expanded', 'true');
  }

  // Closes the gear menu so that it does not cover anything.
  async closeSettings(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.page.getByTestId('settings-panel')).toBeHidden();
  }

  // Saves the project with its still images (the default) via the Export tab and returns the file
  // name and content.
  async saveProject(): Promise<{ fileName: string; text: string }> {
    await this.openTab('Export');
    return this.download(this.page.getByTestId('project-save'));
  }

  // Imports a reference file (JSON) via the file field in the gear menu (the menu stays open).
  async importReference(content: string): Promise<void> {
    await this.openReferenceSettings();
    await this.page.getByTestId('reference-file').setInputFiles({
      name: 'reference.json',
      mimeType: 'application/json',
      buffer: Buffer.from(content),
    });
  }

  // Holds up the color cards and waits for the capture and corner points (step 2, the camera is
  // already running).
  async captureColorCards(): Promise<void> {
    // A camera that already runs shows the old scene until the new image arrives. After the
    // automatic capture the camera is off: choose the scene first, then start, so that the search
    // does not find the old cards. Started that way, the camera shows the color cards from its
    // first image; waiting for them in the video could miss them, because the app may find and
    // capture them and switch the camera off before the probe looks.
    if ((await this.cameraSwitch.getAttribute('aria-checked')) === 'true') {
      await this.showColorCards();
    } else {
      await setScene(this.page, 'colors');
      await this.startSearch();
    }
    await this.captureStill();
    await this.expectCorners();
  }

  // Drags an element with the mouse by the given distance in screen pixels.
  async dragBy(element: Locator, dx: number, dy: number): Promise<void> {
    const box = await element.boundingBox();
    if (box === null) {
      throw new Error('The element to drag is not visible.');
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + dx, y + dy, { steps: 5 });
    await this.page.mouse.up();
  }

  // Waits until the app has set the corner points of both cards (eight in total).
  async expectCorners(): Promise<void> {
    await expect(this.page.locator('svg circle')).toHaveCount(8);
  }
}
