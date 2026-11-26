// jsdom polyfills for components that use canvas/ResizeObserver/scrollIntoView
class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as any).ResizeObserver = (globalThis as any).ResizeObserver ?? RO;
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
HTMLCanvasElement.prototype.getContext = function () {
  return {
    clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillRect() {},
    save() {}, restore() {}, translate() {}, scale() {}, setTransform() {},
    lineCap: 'round', lineJoin: 'round', strokeStyle: '#000', lineWidth: 1, fillStyle: '#000'
  } as any;
};
