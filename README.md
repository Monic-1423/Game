# Mecha-State: Logic Protocol (Web Prototype)

A browser-based 3D puzzle-simulation prototype where players build robot control logic using finite state machines and digital components instead of code.

## What is implemented

- **3D factory scene** with a conveyor, robot arm, sensor beam, and two sort bins.
- **FSM workbench UI** to add/edit states, assign output actions, and define transition rules.
- **Logic component palette** (D flip-flops, MUXes, gates, comparator) that contributes to gate-cost scoring.
- **Clocked simulation** that updates robot behavior every cycle based on current state + input conditions.
- **Scoring model** based on gate count, sorted parts, and collision penalties.

## Controls

1. Use **Logic Components** checkboxes to choose the hardware blocks in your controller.
2. Build the **State Table** (`S0`, `S1`, …) and assign an action (`IDLE`, `PICK`, `DROP_A`, `DROP_B`, `AVOID`) to each state.
3. Add **Transition Rules** (`from`, `condition`, `to`) using sensor conditions.
4. Click **Compile Logic**.
5. Click **Run Simulation** to start clock ticks.

## Launch locally

### Option A: Python static server (quickest)

```bash
cd /workspace/Game
python3 -m http.server 4173
```

Open: `http://localhost:4173`

### Option B: Any static hosting service

Upload the 4 files (`index.html`, `styles.css`, `app.js`, `README.md`) to any static host (Netlify, GitHub Pages, Vercel static) and serve from root.

## Next suggested upgrades

- True **logic-netlist compiler** that converts FSM tables to explicit gate-level equations.
- **Mission system** with fixed robot tasks and score leaderboards.
- **Visual logic graph editor** (drag/drop components and wires) instead of table-only input.
- **Deterministic test scenarios** for educational progression.
