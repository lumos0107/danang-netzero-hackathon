# Demo script (pitch, 29 December 2026)

About 6 minutes on one laptop. Labels in brackets are the Vietnamese buttons when the UI runs in `vi`.

## Before the pitch (15 minutes)

1. `wsl docker compose --profile web up -d --build`, then
   `wsl docker compose run --rm api python -m ecolisten_api.seed --reset` for a clean event list.
2. `http://localhost:8000/api/health` shows `"db":"ok"`.
3. Open Chrome tabs:
   - `localhost:3000/vi` (resident map)
   - `localhost:3000/vi/signin`
4. Sign in as **Ha Le**. Open `/vi/admin/live` and allow the microphone.
5. Test the phone once: play the clip about 1 m from the laptop. Check that it makes an event.
6. Then run the reset again.
7. Without a Vietmap key the base map is OpenStreetMap (OpenFreeMap). It needs internet.
8. With no internet the map switches to the offline fallback and says so. Everything else still runs offline.
9. Once, with internet: `wsl docker compose run --rm api python -m ecolisten_api.fetch_clips`, then the reset.
   The loud-sound event at A Vương 5 then plays a real gunshot from Chư Mom Ray, and the gibbon events at
   Nước Biêu 1 a real gibbon song from Đakrông (CC BY 4.0, credited under the player). The files stay on
   the laptop, so this also works offline.

## Flow

| # | Screen | Do | Say |
|---|---|---|---|
| 1 | `/vi` resident map | Open A Vương 5 from its pin | Every plant is pinned where research found it, and the card shows how precise that is (site, estimated or commune centre). |
| 2 | `/vi/projects/song-tranh-1a` | Point at the plan 417 card | Residents see the official plan, the schedule and the sounds heard this week. They see only a 10 km zone, never a recorder point. |
| 3 | `/vi/report` | Show the 4 steps; do not submit | Reporting takes about 2 minutes and needs no account. A resident can stay anonymous. |
| 4 | Sign in as Minh Tran → `/vi/corp` | Open Sensitivity → Compare → Decision | The ranges come from a formula with provisional weights. It is **not AI and not a biodiversity score**. A person decides and gives a reason. |
| 5 | Sign in as Ha Le → `/vi/admin/live` | Press **Start listening** [Bắt đầu nghe]. Play the clip on the phone | The laptop sends 1-second chunks. The loudness detector answers in under a second. A new AL event appears in "Events from this session". |
| 6 | Same page | Press **See the 7 steps** [Xem 7 bước], then **Play** [Nghe] under **Recorded sound** [Âm thanh ghi được] | Steps 1–3 ran automatically. The event waits at step 4: nothing is sent until a person listens. Only the seconds above the threshold were kept, and only moderators and rangers can play them. Optional: open the A Vương 5 loud-sound sample to play a real gunshot recorded in Chư Mom Ray (credited under the player). |
| 7 | Event page | **Confirm the alert** [Xác nhận cảnh báo], then **Send the alert** [Gửi cảnh báo] | The alert goes to rangers and the developer. The public sees it after 72 h, on a 0.1° grid. |
| 8 | Sign in as Tuan Ho (ranger), back to the event | **Found on site** [Đã thấy tại hiện trường] | An unclear result would send the event back to step 4. |
| 9 | Sign in as Ha Le, back to the event | **Close and lock the log** [Đóng và khóa nhật ký] | 100 % done. Every step has a name, a time and a hash. The chain shows that nobody changed an entry. |
| 10 | `/vi/admin/devices` | Show models 0/3 | The ONNX models from the research team plug in here. Today the detector is a loudness threshold (gunshot F1 0.43 in the team's test). |

## If something fails

- **Hall too noisy or the mic is blocked:** press **Noisy hall? Create a sample event**
  [Phòng ồn? Tạo sự kiện mẫu]. It makes a synthetic 3-second bang that goes through steps 1–3 and can be played back. It is labelled
  Simulated. Then continue from row 6.
- **Event does not appear:** check that the peak level moves when you clap. The detector needs a sharp sound
  about 15 dB above the room noise and louder than −38 dBFS.
- **Web not loading:** run `wsl docker compose --profile web ps`. Then run
  `wsl docker compose logs web --tail 30`.

## Honest limits to say out loud

- Companies, people and their documents are Sample data. Plan 417, communes, tree cover and plant data are real, with sources.
- The laptop test proves the flow, not accuracy in a real forest.
- Measured on 24 Dec 2026 with Chrome's fake microphone: two bangs in a 12-s file gave two events, and quiet chunks gave none.
- Not yet tested: a phone in the pitch room.
