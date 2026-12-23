import Konva from 'konva';
import { fontWeightOf } from '../../model/appearance';
import { fontSizeFor, HEADING_SIZE, VIEWPORTS, type CanvasElement, type DesignTokens, type Frame, type Viewport } from '../../model/schema';
import { canvasFont } from './fonts';

// The height the text needs at this width, so a text box always holds its words.
function measuredHeight(element: CanvasElement, width: number, viewport: Viewport, tokens: DesignTokens): number {
  const { style } = element;
  const node = new Konva.Text({
    text: element.text || ' ',
    width,
    wrap: 'word',
    fontSize: fontSizeFor(style, viewport),
    fontFamily: canvasFont(tokens, style.fontSize >= HEADING_SIZE),
    fontStyle: String(fontWeightOf(style)),
    lineHeight: style.lineHeight,
  });
  const height = Math.ceil(node.height());
  node.destroy();
  return height;
}

export function fitTextFrame(element: CanvasElement, frame: Frame, viewport: Viewport, tokens: DesignTokens): Frame {
  return element.shape === 'text' ? { ...frame, height: measuredHeight(element, frame.width, viewport, tokens) } : frame;
}

// Call after an edit to the words or their type.
export function fitText(element: CanvasElement, tokens: DesignTokens): void {
  for (const viewport of VIEWPORTS) {
    const frame = element.frames[viewport];
    if (frame) element.frames[viewport] = fitTextFrame(element, frame, viewport, tokens);
  }
}
