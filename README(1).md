# Helioscope

**An interactive 3D model of the Solar System.**

Helioscope is a browser-based solar-system visualisation built with React and Three.js. Explore the Sun, planets and selected moons in a live 3D scene, adjust the simulation speed, inspect orbital paths, and select celestial bodies to view key facts.

## Features

- **Interactive 3D scene** — explore the solar system with camera orbit and zoom controls.
- **Animated orbital motion** — planets and included moons move around their parent bodies.
- **Kepler-based planetary speeds** — planetary orbital speeds are derived from their orbital distance using the project's simulation model.
- **Selectable worlds** — select a body from the scene or the Worlds panel to focus the camera and open its information.
- **Celestial information** — view each body's type, diameter, distance, orbital period, rotation period and moon count, where available.
- **Simulation controls** — pause or resume time and adjust the speed from 0.25× to 30×, with 1×, 5× and 20× presets.
- **Visual options** — show or hide labels and orbital trails.
- **Saved preferences** — simulation speed, labels and trails are stored in browser local storage.
- **Responsive interface** — controls adapt to desktop and mobile screen sizes.
- **Reduced-motion support** — the app starts at a slower simulation speed when the device requests reduced motion and no saved preferences are present.

## Included celestial bodies

The current model includes the Sun, all eight planets, Earth's Moon, and the four Galilean moons of Jupiter:

- Sun
- Mercury
- Venus
- Earth and the Moon
- Mars
- Jupiter, Io, Europa, Ganymede and Callisto
- Saturn
- Uranus
- Neptune

Planet and moon sizes and distances are scaled for visualisation. They are not displayed to true physical scale.

## Controls

| Action | How to use it |
| --- | --- |
| Rotate the view | Drag in the 3D scene |
| Zoom | Scroll or use the trackpad |
| Focus a world | Select it in the scene or Worlds panel |
| Return to overview | Select **Overview** in the information panel |
| Pause or resume | Select the Pause/Resume control or press `Space` |
| Change simulation speed | Use the speed slider or a preset |
| Show or hide labels | Toggle **Labels** |
| Show or hide orbital paths | Toggle **Trails** |
| Clear the selected world | Press `Esc` |

## Technology

The project uses:

- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Three.js](https://threejs.org/)
- [React Three Fiber](https://r3f.docs.pmnd.rs/)
- [React Three Drei](https://drei.docs.pmnd.rs/)
- [Zustand](https://zustand.docs.pmnd.rs/)
- [TanStack Start](https://tanstack.com/start/latest)
- [Vite](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/)

The repository also contains application authentication, database, and WebRTC peer-to-peer networking infrastructure. The presence of this infrastructure does not, by itself, mean that multiplayer gameplay is exposed as a finished Helioscope feature.

## Getting started

### Requirements

- Node.js with support for the project's runtime and tooling
- npm

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

The Vite development server is configured to use port `8080`:

```text
http://localhost:8080
```

### Create a production build

```bash
npm run build
```

The build command also runs the database migration step.

### Preview the production build

```bash
npm run preview
```

## Project commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build the application and run database migrations |
| `npm run build:dev` | Create a development-mode build |
| `npm run preview` | Preview the built application |
| `npm run typecheck` | Run the TypeScript type checker |
| `npm run lint` | Run ESLint |
| `npm test` | Run the project's automated tests |
| `npm run db:migrate` | Run database migrations |

## Project structure

```text
.
├── migrations/              # Database migrations
├── public/                  # Public assets and PWA resources
├── scripts/                 # Build, migration, preview and validation scripts
├── server/                  # Server middleware
└── src/
    ├── components/
    │   ├── solar/
    │   │   ├── bodies.ts    # Celestial body definitions and orbital data
    │   │   ├── Hud.tsx      # Interface, controls and body information
    │   │   ├── SolarApp.tsx # Main application component
    │   │   ├── SolarScene.tsx # Three.js solar-system scene
    │   │   ├── store.ts     # Simulation state and saved preferences
    │   │   └── textures.ts  # Celestial body textures
    │   └── ...
    ├── lib/
    │   ├── auth/            # Authentication utilities
    │   ├── multiplayer/     # WebRTC peer-to-peer networking module
    │   └── ...
    ├── routes/              # TanStack Router routes
    └── styles.css           # Application styles
```

## Simulation notes

- The simulation uses a visual scale so that the outer planets can remain visible and accessible in the scene.
- One Earth orbit at 1× simulation speed is configured to take 32 seconds.
- Planetary orbital speeds are calculated from their modelled orbital distances. Moon speeds are explicitly configured in the body definitions.
- The displayed astronomical facts are informational labels supplied by the project's celestial-body data.
- The model is designed for interactive exploration and education, not precision astronomical prediction.

## Deployment

The Vite configuration includes a Nitro production build configured for Vercel. Deployment should use the repository's build command:

```bash
npm run build
```

Configure any required environment variables in the deployment environment before building or running the application. The exact requirements depend on which server-side and authentication features are enabled in the deployment.

## Contributing

1. Fork the repository.
2. Create a branch for your change.
3. Make and test your changes.
4. Run the relevant checks, such as `npm run typecheck`, `npm run lint` and `npm test`.
5. Open a pull request with a clear description of the change.

## License

No project-level license file was identified in the supplied project archive. Add a `LICENSE` file and update this section before distributing the project under a specific open-source license.
