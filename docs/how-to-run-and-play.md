# Realm Siege: cách chạy và cách chơi

Game thủ thành co-op 1 đến 4 người, chạy trong trình duyệt. Mọi người cùng giữ một toà thành qua 10 đêm, mỗi người cầm một phe.

## Chạy game

Cần Node.js 24 trở lên (đang dùng 24.14).

1. Mở thư mục `realm-siege`, bấm đúp `play.cmd`. Lần đầu máy sẽ tự cài thư viện, sau đó đóng gói client và bật máy chủ.
2. Trên máy chủ mở `http://localhost:2600`.
3. Bạn bè cùng mạng LAN mở địa chỉ `http://<IP máy chủ>:2600` mà cửa sổ máy chủ in ra. Chơi qua Internet thì cần mở cổng 2600 hoặc dùng Tailscale, ZeroTier, Radmin VPN.
4. Mỗi người nhập tên, chọn một phe (nên chọn khác nhau), người vào đầu tiên bấm **Bắt đầu trận**.

Lệnh tay nếu không dùng `play.cmd`:

| Lệnh | Việc |
| --- | --- |
| `npm install` | Cài thư viện (một lần) |
| `npm run play` | Đóng gói client rồi bật máy chủ |
| `npm run bundle` | Chỉ đóng gói client vào `client/out` |
| `npm start` | Chỉ bật máy chủ |
| `npm test` | Bot tự chơi trọn trận cho cả 4 phe, kiểm tra không lỗi |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |

Sau khi sửa mã: tắt cửa sổ máy chủ, chạy lại `play.cmd`, rồi bấm Ctrl+F5 trong trình duyệt.

## Cách chơi

- **Mục tiêu:** Chính điện ở giữa thành còn máu sau đêm thứ 10. Chính điện được vá 1000 máu mỗi sáng.
- **Ban ngày** (75 giây ngày đầu, 60 giây các ngày sau, bấm *Sẵn sàng đón đêm* để bỏ qua): chọn quân ở thanh dưới rồi đặt nhà ở bất kỳ chỗ nào còn trống trong sân, phím R để xoay. Bấm vào nhà rồi chọn *Dời nhà* để chuyển chỗ miễn phí. Vòng vàng 10 m và dòng chữ cạnh chuột cho biết thế nhà nào sẽ thành hoặc mất. Mỗi công trình nuôi một đội quân và tự bổ sung lính chết. Giữ Shift để đặt liên tiếp.
- **Ban đêm:** quân tự đánh và tự dùng kỹ năng. Xạ thủ và pháp sư đứng trên tường của mặt được giao. Quân cận chiến chờ sau cổng; bấm **Xông ra** hoặc **Thu quân** (phím Space) để ra lệnh cho tất cả, hoặc chọn từng công trình để ra lệnh riêng.
- **Giao mặt tường:** bấm vào công trình, chọn Bắc, Đông, Nam hoặc Tây. Thanh trên cùng báo trước quái sẽ đánh mặt nào.
- **Vàng** chỉ đến từ hạ quái (chia đều cho mọi người, cộng thưởng riêng của từng phe) và một khoản nhỏ mỗi sáng. Không có kinh tế.
- **Ít mà tinh:** mỗi người tối đa 8 đội quân và 3 thánh thú. Muốn mạnh hơn thì nâng cấp đội (cần Lò rèn cấp tương ứng), học công nghệ, xây tháp và nâng tường.
- **Cây công nghệ** (phím T): mỗi phe 3 nhánh, mỗi nhánh 6 bậc học từ trên xuống. Bậc 2 mở một loại quân tinh nhuệ, bậc 5 mở một thánh thú, bậc 3 và bậc 6 là "chọn 1 trong 2" đổi cách đánh (hút máu hay chém quét, tên xuyên hay chí mạng...), chọn hướng này thì hướng kia đóng đến hết trận. Khởi đầu có 3 điểm, mỗi sáng thêm 2 điểm và 1 điểm cho mỗi cấp Học viện. Một nhánh trọn vẹn tốn 11 điểm. Bảng cây nằm trong `shared/tech-trees.ts`.
- **Thánh thú** phải mở bằng cây công nghệ. Chiêu của thánh thú và anh hùng có thể để tự dùng, hoặc tắt tự dùng và bấm tay để thả đúng chỗ.
- **Anh hùng:** chuột phải để điều đi, phím Q thả chiêu vào chỗ con trỏ. Chết thì 25 giây sau hồi sinh.
- **Quái chỉ có ba chỉ số thủ:** kháng vật lý, kháng phép, chặn. Chặn trừ thẳng vào mỗi đòn, nên đòn nhỏ bắn nhanh gần như vô dụng trước quái khiên; sát thương theo thời gian bỏ qua chặn.
- **Trùm:** Cốt Long (đêm 5), Chúa Tể Vực Thẳm (đêm 8), cả ba trùm cùng Vua Lich (đêm 10). Trùm không dừng lại đánh quân mà đi thẳng vào Chính điện.
- Đêm kéo dài quá 5 phút thì bầy quái nổi điên, bỏ qua quân và lao vào Chính điện.

### Phím

| Phím | Việc |
| --- | --- |
| W A S D hoặc mũi tên | Di chuyển góc nhìn |
| Lăn chuột | Thu phóng |
| Giữ chuột giữa và kéo | Kéo góc nhìn |
| Chuột trái | Chọn công trình, đặt công trình, thả chiêu |
| Chuột phải | Điều anh hùng, hoặc huỷ thao tác đang làm |
| Q | Chiêu anh hùng tại con trỏ |
| Space | Tất cả quân cận chiến xông ra hoặc thu về |
| T | Cây công nghệ |
| Esc | Huỷ hoặc đóng |

## Đồ hoạ và máy yếu

Góc trên bên phải có nút chọn Thấp, Vừa, Cao và số FPS. Mức Thấp tắt hiệu ứng Eteru, chỉ còn vòng báo phạm vi chiêu. Nếu FPS dưới 26 trong 5 giây, game tự hạ xuống Thấp một lần.

## Thử nhanh khi chỉnh game

Bật máy chủ với biến môi trường `REALM_SIEGE_CHEATS=1` thì lệnh thử được chấp nhận. Trong console trình duyệt:

```js
realmSiege.net.send({ t: 'cheat', gold: 20000, night: 7 }) // thêm vàng và nhảy tới sáng ngày 7
```

Không bật biến này thì máy chủ bỏ qua lệnh đó.

## Hiện trạng

Đã có: 4 phe (Thánh Quang, Tháp Ngà, Chiến Cuồng, Rừng Thẳm), mỗi phe 7 đến 8 loại quân có kỹ năng hồi chiêu, 3 thánh thú và 1 anh hùng; 13 loại quái và 3 trùm; công trình hỗ trợ, tháp, nâng tường; cây công nghệ 3 nhánh mỗi phe; 10 đêm; hiệu ứng chiêu bằng Eteru; chơi mạng 1 đến 4 người; vào lại trận bằng cùng tên khi rớt mạng.

Hình ảnh:

- 12 thánh thú, 3 trùm, quỷ phá thành và 4 anh hùng có model riêng dựng bằng mã, có khớp động (vỗ cánh, bước chân, vung đuôi, chồm khi đánh). Mã nằm trong `client/src/creatures`.
- Quái thường có 10 dáng riêng (`client/src/monster-shapes.ts`); quân thường của người chơi dùng 10 dáng chung (`client/src/unit-shapes.ts`). Hai nhóm này vẽ gộp (instancing) để chịu được hơn nghìn con, nên chỉ nhún khi đi và chồm khi đánh.
- Ban đêm có lửa đuốc trên bốn cổng. Bảng xây dựng tự thu gọn khi đêm xuống, bấm "Mở bảng xây dựng" để mở lại.

Âm thanh: toàn bộ tổng hợp bằng Web Audio trong `client/src/audio`, không có tệp âm thanh. Có tiếng chiêu theo hệ, tên bắn, nổ, tường vỡ, tù và đầu đêm, trùm gầm, nhạc nền ngày và trống trận dồn theo số quái. Thanh âm lượng ở góc trên phải. Trình duyệt chỉ cho phát tiếng sau lần bấm chuột hoặc phím đầu tiên.

Đã kiểm tra tự động (`npm test`): trọn trận bằng bot cho từng phe và cho 4 người, thắng sau đêm 10, và 4 máy khách thật nối WebSocket (người thứ năm bị từ chối, chỉ chủ phòng bắt đầu, nhà đè lên nhau, rớt mạng rồi vào lại đúng ghế).

Chạy thử cân bằng: `node tools/balance-run.ts 1,2,4` in máu Chính điện sau từng đêm.

Còn tạm:

- **Cân bằng mới dựa trên bot.** Bot một mình thua ở đêm 9 hoặc 10, hai bot thua ở đêm 10, bốn bot thắng với Chính điện còn hơn nửa máu. Bot không chọn công nghệ khéo và không điều anh hùng, nên người thật sẽ khá hơn; chưa có người thật chơi trọn trận.
- Model là low-poly dựng bằng mã, không phải model điêu khắc có texture.
- Chưa có bản đồ thu nhỏ và chưa lưu trận.
- Chưa thử với bốn người thật trên bốn máy, và chưa đo tốc độ trên máy yếu.
