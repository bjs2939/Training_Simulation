# Prototype 0.1 asset report

## Demo 2 · Electrical troubleshooting

| Priority | Generated in code | Best upgrade if the demo becomes a real module |
| --- | --- | --- |
| 1 | Multimeter housing, LCD, selector, and red and black probes | A reference-accurate meter and probe set with named moving parts. Keep the LCD and measurement logic in code. |
| 2 | Motor housing, cooling fins, fan and skid | A recognizable motor matching the equipment learners will actually see, with a separate pivoted fan. |
| 3 | Cabinet, hinged door, disconnect, illuminated lamps, proving unit and internal wiring | Keep interactive geometry and add textured or modeled manufacturer-specific details only after equipment is selected. |
| 4 | Fuse holder, removable cartridge, spare bins and lock/tag device | Accurate silhouettes and markings if identifying or fitting exact parts becomes a learning objective. |
| 5 | Door swing, disconnect motion, appearing lock and tag, cartridge removal and insertion, and motor rotation | Hand, probe-contact, and cartridge-handling animations if a later exercise assesses physical technique. |

The electrical demo uses procedural materials and labels. Its red and black probes are part of the meter model, and readings come from selecting a mode and interacting with a labeled point. The player does not place individual probe tips.

| Area | Generated in code | Worth adding later |
| --- | --- | --- |
| Mechanical room | Concrete enclosure, service door, floor joints, safety markings, steel beams and fixtures | Tileable concrete, painted steel and rubber textures to add wear and surface detail |
| Pump and motor | Low-poly pump casing, skid, fasteners, inlet, fins and coupling guard | A reference-accurate pump and motor assembly, especially if students will identify real components |
| Piping and vessel | Cylindrical tank, weld bands, feet, steel piping, flanges and orange handwheel | Modeled elbows and specific valve bodies when connection type or equipment identification matters |
| Controls and instrumentation | Hinged cabinet, toggle, lamp, gauge with moving needle and labels drawn at runtime | Reference-accurate switchgear and gauge face for the selected module |
| Workbench | Steel bench, drawers, backboard and parts tray | Task-specific tools when learners need to recognize or manipulate them |
| Animation | Cabinet hinge, valve wheel, switch position and gauge needle | Rigged hands or human animations if a later module requires tool handling or instructor demonstrations. Retain procedural pivots for simple machinery. |

## Suggested import specifications

- Prefer binary glTF 2.0 (`.glb`) for models and animation clips. Use meter scale and consistent orientation. Set hinges, handles and shafts to sensible local pivots. Export independently moving parts as named nodes.
- Start with 1K textures for general props and reserve 2K maps for equipment inspected at close range. Use PNG or JPEG as appropriate, and consider KTX2 after measuring runtime load and memory.
- Keep camera collision shapes simple. Retain labels as editable UI or generated textures when text needs to change across modules.
- Use the tracked placeholders in `public/models`, `public/textures`, `public/audio` and `public/animations`. Resolve public URLs using Vite’s base path. Add the version-matched Babylon glTF loader when the first model is integrated.
- Record asset provenance and redistribution terms before committing third-party files.
