/* eslint-disable @typescript-eslint/no-explicit-any */
// 抖音小游戏入口：建立主画布、按需重绘、把触摸事件交给界面层。
import { createApp } from "./app";

declare const tt: any;

const sys = tt.getSystemInfoSync();
const canvas = tt.createCanvas();
const ctx = canvas.getContext("2d");
const dpr = sys.pixelRatio || 2;
canvas.width = sys.screenWidth * dpr;
canvas.height = sys.screenHeight * dpr;
ctx.scale(dpr, dpr);

const safeTop = sys.safeArea ? sys.safeArea.top : 24;
const safeBottom = sys.safeArea ? Math.max(0, sys.screenHeight - sys.safeArea.bottom) : 0;

const app = createApp(ctx, sys.screenWidth, sys.screenHeight, safeTop, safeBottom);

function loop(): void {
  if (app.isDirty()) app.render();
  requestAnimationFrame(loop);
}

tt.onTouchStart((event: any) => {
  const touch = event.touches && event.touches[0];
  if (!touch) return;
  app.touch(touch.clientX, touch.clientY);
});

if (tt.showShareMenu) tt.showShareMenu({ withShareTicket: false });

// 调试与自动化探针：只读当前状态，不改游戏。
(globalThis as any).__summerGoose = { getState: () => app.getState() };

loop();
