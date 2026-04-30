# Lost in Space: A 3D Adventure Game

Lost in Space is a 3D adventure game built with Next.js and React, leveraging `@react-three/fiber` for immersive 3D rendering. Players navigate through various space-themed maps, manage oxygen levels, collect essential spaceship parts, fight alien enemies, and ultimately aim to repair their broken ship and escape.

## Features

*   **Immersive 3D Environment**: Explore beautifully crafted 3D maps with dynamic lighting and atmospheric effects.
*   **Survival Mechanics**: Keep an eye on your oxygen levels! Refill at oxygen stations and avoid hazards to survive.
*   **Exploration and Collection**: Discover and collect crucial spaceship parts, energy cores, and other pickups (ammo, health) scattered across different planets.
*   **Combat System**: Engage in battles with alien enemies, including challenging boss encounters.
*   **Progressive Levels**: Traverse through multiple unique maps, each with distinct objectives and environmental challenges.
*   **Checkpoint System**: Save your progress at various checkpoints to avoid losing too much ground.
*   **Dynamic Sound Effects**: Enjoy a range of synthesized sound effects for actions like jumping, landing, collecting, and combat.
*   **Customizable Settings**: Adjust sound volume and mouse sensitivity to tailor your gameplay experience.

## Gameplay

Players start at a crash site, tasked with collecting spaceship parts to repair their vessel. The journey involves exploring alien caves, ancient space ruins, and overcoming obstacles and enemies. Each map presents a new objective, from finding an energy core to defeating an alien overlord, all while managing vital oxygen resources.

### Maps & Objectives

1.  **Crash Site**: Collect 3 spaceship parts to begin repairs.
2.  **Alien Cave**: Locate and acquire the mysterious Energy Core.
3.  **Space Ruins**: Gather additional parts and defeat the Boss to fully repair the spaceship and escape through the portal.

### Controls

*   **Movement**: `WASD` or Arrow Keys
*   **Jump**: `Spacebar`
*   **Shoot**: `F` or Mouse Click
*   **Camera Rotation**: Mouse Drag (Desktop) or Touch Controls (Mobile)
*   **Settings Menu**: `Escape` key

## Technical Details

The game is built using:

*   **Next.js**: A React framework for production.
*   **React**: For building the user interface.
*   **@react-three/fiber**: A React renderer for Three.js, enabling declarative 3D scenes.
*   **@react-three/drei**: A collection of useful helpers and abstractions for `@react-three/fiber`.
*   **Web Audio API**: For real-time sound effect synthesis.

## Installation and Setup

To run this project locally, follow these steps:

1.  **Clone the repository:**
    ```bash
    git clone [repository-url]
    cd lost-in-space-source
    ```
2.  **Install dependencies:**
    ```bash
    npm install
    # or yarn install
    ```
3.  **Run the development server:**
    ```bash
    npm run dev
    # or yarn dev
    ```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.


