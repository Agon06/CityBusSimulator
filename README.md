# Three.js Interactive Traffic Network

This demo renders a live 3D traffic grid with:

- functional roads across the whole network
- moving cars and buses that raise congestion on occupied roads
- route comparison between a selected start and destination
- faint alternative routes plus a neon green fastest path
- red/orange congestion coloring on busy roads
- a special bus that follows the current fastest route and reroutes as traffic changes
- street-name labels and a live ETA comparison panel

## Files

- `index.html`
- `styles.css`
- `main.js`

## Run

From `C:\Users\Lenovo\Desktop\KOO\threejs-demo`:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Controls

- Use the `Start` and `Destination` selects in the top-left panel.
- From the browser console you can also call:

```js
window.setRouteNodes("N0_0", "N4_3");
```

## Routing model

The fastest route uses:

`weight = road distance + (live vehicles on that road * traffic delay factor)`

Alternative routes are enumerated from the current graph and redrawn every time traffic updates.
