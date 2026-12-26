# Home camp: contract
The home menu becomes a camp the player walks around in, drawn in the same 3D look as the run. Read data.js (end of file: CAMP, SPOTS, DECOS), CONTRACT3D.md, kit3d.js, view3d.js, scene3d.js.
Flow: painted title poster (screen 'title', first load only) -> camp (screen 'menu') -> any screen -> back to the camp. Without WebGL (View3.ok false) the old menu stays exactly as it is.
Camp space: x 0..1000, z 0..660 (game y = z), floor y = 0, camera from the south at 52 degrees, a little closer than in a run.
## camp3d.js, global Camp3
Camp3.build() -> {group, sky, fog, update(t, dt), dispose()}: a small floating island at sunset with the 5 SPOTS as landmarks on it. Decorations are Kit.def('deco:<id>') models, cap 12 each, ink on, y = 0 base, front faces +z (toward the camera) at yaw 0.
## hub.js, global Hub
Hub.on (camp is showing), Hub.enter(), Hub.leave(), Hub.near -> spot id or '' (hunter stands near it), Hub.open(decoId) boolean, Hub.how(decoId) -> 'Reach level 12.' etc.
Hub.edit (decorating), Hub.setEdit(bool). While editing: Hub.hold -> {k, isNew, ok} or null (the piece in hand). Hub.take(decoId) starts a new piece, Hub.rotate(), Hub.put() -> boolean, Hub.drop() cancels (a moved piece returns), Hub.remove() deletes the held piece, Hub.count() pieces placed. The canvas handles drags and taps on pieces.
Hub.fresh() -> list of newly unlocked deco names since last time, once.
Hub calls UI.camp({near, edit, hold, count}) whenever one of those changes.
## ui.js
UI.show('title'), UI.show('menu') draws the camp overlay when Hub.on, else the old menu. UI.camp(state) updates it in place.
