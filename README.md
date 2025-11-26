# Top-down Zombie Shooter (Prototype)

This is a minimal prototype: a top-down shooter where the player (a boy) stands at the center, can aim in all directions, and shoot unlimited ammo at zombies spawning from the edges. You can upload custom images to use as zombie faces at runtime.

## 🎮 Play the Game

**[Play Now!](https://mukeshmatthew28.github.io/SHOOTING-ZOMBIE/)**

Click the link above to play the game directly in your browser - no installation required!

## Running locally
- You must serve the files over HTTP (browsers block some features when opened as file://).
- From PowerShell you can run:

```powershell
cd 'C:\mygames 2'
python -m http.server 8000; # requires Python installed
# then open http://localhost:8000 in your browser
```

Or install `http-server` (Node):

```powershell
npm install -g http-server; http-server -p 8000
```

## How to use
- Move the mouse to aim (player rotates 360°).
- Hold the left mouse button to shoot (unlimited ammo).
- Upload images using the "Upload zombie face images" control; newly spawned zombies will use random uploaded images as faces.
- Click "Clear faces" to remove uploaded faces.

## Extending
- If you want movement for the player, score, health, different zombie types, or sounds, tell me which feature to add next and I can implement it.
