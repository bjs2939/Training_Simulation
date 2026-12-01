# Training Simulation

Browser-based 3D interactive training simulator for industrial maintenance, safety and technical education. Built with Babylon.js, TypeScript and Vite, with planned SCORM and LMS integration.

## Prototype 0.1

[Play the simulator on GitHub Pages](https://bjs2939.github.io/Training_Simulation/)

**Plant Room** is a first-person mechanical room made from code-generated geometry and materials. The provisional pump bay exercise asks learners to identify a pump, open a cabinet, enable a demo switch, operate a handwheel and read a pressure gauge. The controls and readings belong to fictional equipment. Mr. Canales can use this prototype to review the interface and help choose the real learning objectives for a future module.

Choose **Demo 1 · Pump Inspection** for the original five objectives or **Demo 2 · Electrical Troubleshooting** for the eight-objective WO-202 scenario. Demo 2 adds simulated isolation, meter proving, a cabinet voltage test and recheck, an open-fuse diagnosis, a matching cartridge replacement, and motor verification. It uses fictional components and readings. An electrical safety specialist should review any future curriculum based on it.

## Run locally

Install Node.js 22.12 or higher with npm. From the repository directory, run:

```sh
npm ci
npm run dev
```

Open the local URL Vite prints in a desktop browser with WebGL enabled. Students only need a browser when the build is served over HTTP or HTTPS.

| Control | Action |
| --- | --- |
| Start simulation / Resume simulation | Enter the room and capture the mouse if the browser permits it |
| WASD or arrows | Walk and strafe |
| Shift | Hold to sprint at 1.5× your walk speed |
| Mouse | Move to look. If mouse capture is unavailable, keep the cursor over the room. |
| E | Use the equipment under the crosshair within 3 meters |
| F | Toggle first-person and third-person view. On touch, tap View. The technician walks or runs with movement. |
| 1 / 2 / 3 | Select voltage, resistance, or continuity after collecting the Demo 2 meter. Touch users can tap the mode buttons. |
| V | Cycle voltage → resistance → continuity → voltage after collecting the Demo 2 meter. |
| Touch | Drag the bottom-left joystick to move, swipe the room to look, and tap Interact or Pause |
| Escape | Release the cursor and pause |
| Movement settings | Adjust walk speed and look sensitivity |
| Restart session | Reset player position, equipment and objectives |

The base score is the percentage of objectives completed. Each incorrect action deducts 5 points, with a minimum score of zero. Pump interactions can change equipment out of sequence. The electrical demo blocks unsafe or out-of-order actions before they change equipment state. Passing requires completing the selected demo with a score of at least 70. The clock counts active play.

## Checks and build

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The production website is in `dist/`. Vite emits relative asset paths so the build can run under a hosting subdirectory or be used as the starting point for future LMS packaging. Run the checked-in Chromium smoke test with a recent installed Chrome or Edge, using PowerShell for the example below.

```powershell
$env:BROWSER_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm run test:browser
```

The browser checks use real input for movement, pointer lock and interaction. A development-only test fixture positions and aims the camera to make the five equipment checks repeatable. The tests save screenshots under `artifacts/` and verify that the production build launches under a nested URL.

## Architecture

| Directory | Responsibility |
| --- | --- |
| `src/engine` | WebGL startup, lighting, gravity and resize |
| `src/environment` | Procedural room, meshes, equipment animation and target bindings |
| `src/player` | First-person camera, movement and collision ellipsoid |
| `src/interaction` | Distance-limited picking with mesh occlusion and action dispatch |
| `src/training` | Ordered objectives, electrical interlocks, reusable multimeter, scoring and active time |
| `src/integration` | Completion result and replaceable reporting interface |
| `src/ui` | Menus, controls, objective display, feedback and results |

The training session receives equipment action IDs and state. To replace a procedural component, bind the same target to the imported meshes and retain simple collision geometry where useful. The reporter receives completion, pass status, score, duration and objective counts. The default reporter supports standalone play. A future LearnWorlds adapter can translate those values to SCORM after the target package version and launch requirements are confirmed.

## Current limits and next steps

- Desktop mouse look works with or without pointer lock. Touch users drag to look. Physical mobile devices and non-Chromium browsers need separate verification.
- Equipment state lives in the active tab. Reloading starts a fresh session.
- Simulated pressure uses three fixed values. The room supports familiarization and interaction testing. A training expert should define and validate any real maintenance procedure before curriculum use.
- SCORM packaging, LearnWorlds launch and persistence are future work. Confirm pointer lock in the LMS launch context when that work begins.
- See the [asset report](ASSET_REPORT.md) for what was generated and where imported assets would improve the next iteration.
