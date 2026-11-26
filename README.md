# RehabQuest

Rehab games for laptop, smart TV and smart board. TypeScript + Vite, with optional camera tracking (MediaPipe pose).
<img width="1260" height="832" alt="Bild rehab 1" src="https://github.com/user-attachments/assets/04a3f4e5-2601-4d38-b2db-87e52eefe1e5" />
<img width="1260" height="832" alt="reahb 2" src="https://github.com/user-attachments/assets/41aea161-770f-4d1f-818c-b7fef55a9bcf" />

## Start

```bash
npm install
npm run dev        # http://localhost:5173 (also reachable on your Wi-Fi)
npm run build      # static site in dist/
```

## Smart TV / smart board

1. **Same Wi-Fi:** run `npm run dev`, open the "Network" URL (e.g. `http://192.168.1.20:5173`) in the TV browser.
2. **HDMI:** plug the laptop into the TV or board and press **Fullscreen**.
3. **Hosting:** upload `dist/` to Netlify Drop or any web server, open the link on the device.

The layout scales with the screen size. Everything works by touch, mouse, keyboard or TV remote (arrows + OK, Back = Esc/Backspace).

## Modes (5 levels each, next level unlocks after a win)

| Mode | What you do | Level 1 -> 5 |
|---|---|---|
| Movement Challenge | Touch the amber pad (numpad 1-9 also works) | 4.0 s -> 1.7 s per target, 8 of 10 to win |
| Balance Game | Hold a stance, press "Foot down" if you lose it | feet together -> one leg 30 s |
| Walking Mission | Tap +1 per step to reach the destination | 30 -> 220 steps |
| Strength Levels | Count reps, 20 s rest between sets | sit-to-stand, overhead arm raises, mini squats |
| Mirror Moves | Copy the pose on screen (arms up, arms out, knee lift) | 4 -> 8 poses, longer holds, less time |

Progress, XP and history are stored in the browser (localStorage).

## Customize

Targets, times and exercises are small lists at the top of each game in `src/games.ts`.

## Notes

Not a medical device. Exercises should be chosen with a therapist, with a helper or stable support nearby.
Next steps: automatic step/rep detection (webcam pose or phone sensors), therapist export, sound cues.

## Camera tracking (Walking, Balance, Strength, Mirror Moves)

Open a mode, then switch **Camera tracking: On**. The camera counts steps and reps, ends a balance hold on a foot-down or big sway, and checks poses.

- Stand 2-3 m away, whole body in view, good light. Arm exercises only need the upper body.
- Browsers allow the camera only on `localhost` or **https**. On another device use `npm run dev:https` (accept the certificate warning) or the Netlify link.
- Video never leaves the device. `npm install` downloads the pose model once; if that fails the app loads it online.
- Smart TVs usually have no camera: use the laptop camera with HDMI, or a smart board / TV with a USB webcam.
- Tap buttons (+1, Foot down, Done) always work as a backup.
