# WebXR Hand Lab

Replay a pinch, grab and two-hand turn on a desktop. The same gesture rules can take fingertip positions from a WebXR session. The scene uses one block and four fingertip markers. There are no recorded movements, remote services or analytics.

## Try it

With Node.js 22.18 or newer, run `npm ci` and `npm run dev`. Open the local address in a WebGL 2 browser. **Replay grab** moves the block to the right and releases it. **Replay turn** rotates it by 60 degrees. **Reset** restores the starting pose.

For a headset, build with `npm run build` and serve `dist/` from a trusted HTTPS origin. Choose **Enter VR** and grant hand access only if you want to use it. The browser needs immersive VR, floor-relative coordinates and hand tracking. Live tracking quality and physical headset behavior have not been tested. Stay in a clear stationary play area.

## Input

```text
thumb tip + index tip (metres, XYZ)
            ↓
      distance + midpoint
            ↓
  pinch near block   → grab and carry
  two free pinches   → rotate by the change of bearing
  open / lost hand   → release
```

A pinch starts below 20 mm and continues until 35 mm. The midpoint has to be within 95 mm of the center to begin a grab. Rotation ignores jumps over 0.3 radians per update. The pure functions in [gestures.js](gestures.js) also accept generated frames. No hand data leaves the page.

## Test and license

Run `npm test` with Chrome installed for rule tests, a production build and browser replay checks. MIT. The [Three.js license](public/THREE-LICENSE.txt) accompanies the build.
