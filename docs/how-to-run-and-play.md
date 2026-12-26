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
- **Ban ngày** bạn xây và dời nhà, học công nghệ và sắp quân. Mức Tập sự không đếm ngược trước khi có người sẵn sàng. Bấm *Đón đêm* để gọi quái sớm. Khi đặt nhà, nhấn R để xoay hoặc chuột phải để hủy.
- **Ban đêm:** quân tự đánh và tự dùng kỹ năng. Đội bắn xa đứng trên tường và tự chạy tới chỗ có quái. Quân cận chiến giữ sau cổng.
- **Điều một đội:** nhấn giữ vào một người lính hoặc lá cờ của đội, kéo tới chỗ muốn rồi thả. Thả ngoài tường thì đội cận chiến xông ra. Lệnh ra ban đêm hết khi trời sáng. Bấm vào cờ mà không kéo thì mở bảng của đội.
- **Kèn lệnh:** nhấn Space, mọi đội cận chiến và thánh thú lao tới chỗ con trỏ. Nhấn lần nữa thì tất cả về giữ thành.
- Khi đặt nhà quân, màu vàng đánh dấu khu vực đội đó giữ tốt nhất, màu đỏ báo hướng quái tới. Nền tím nghĩa là chưa có tin.
- **Vàng** chỉ đến từ hạ quái (chia đều cho mọi người, cộng thưởng riêng của từng phe) và một khoản nhỏ mỗi sáng. Không có kinh tế.
- **Ít mà tinh:** mỗi người tối đa 8 đội quân và 3 thánh thú. Muốn mạnh hơn thì nâng cấp đội (cần Lò rèn cấp tương ứng), học công nghệ, xây tháp và nâng tường.
- **Cây công nghệ** (phím T): mỗi phe 3 nhánh, mỗi nhánh 6 bậc học từ trên xuống. Bậc 2 mở một loại quân tinh nhuệ, bậc 5 mở một thánh thú, bậc 3 và bậc 6 là "chọn 1 trong 2" đổi cách đánh (hút máu hay chém quét, tên xuyên hay chí mạng...), chọn hướng này thì hướng kia đóng đến hết trận. Khởi đầu có 3 điểm, mỗi sáng thêm 2 điểm và 1 điểm cho mỗi cấp Học viện. Một nhánh trọn vẹn tốn 11 điểm. Bảng cây nằm trong `shared/tech-trees.ts`.
- **Thánh thú** phải mở bằng cây công nghệ. Chiêu của thánh thú và anh hùng có thể để tự dùng, hoặc tắt tự dùng và bấm tay để thả đúng chỗ.
- **Anh hùng:** chuột phải để điều đi, phím Q thả chiêu vào chỗ con trỏ. Chết thì 25 giây sau hồi sinh.
- **Cẩn thận quân mình!** Ban đêm, nếu tự bấm chiêu tấn công có cảnh báo mà trượt hết quái, mỗi đồng minh trúng đòn mất 8% máu tối đa và một đoạn tường hoặc cổng trúng đòn mất 4%. Phép nộ (B) trượt cả đợt sẽ dội lại mặt đã chọn, làm quân ta trong vùng mất 15% và cổng mất 10% (nếu cổng đã vỡ thì trừ vào tường). Sát thương này luôn chừa ít nhất 1 máu. Cả đội thấy ai vừa đánh trượt. Tắt “Bong bóng cà khịa” để chỉ xem thiệt hại.
- **Quái chỉ có ba chỉ số thủ:** kháng vật lý, kháng phép, chặn. Chặn trừ thẳng vào mỗi đòn, nên đòn nhỏ bắn nhanh gần như vô dụng trước quái khiên; sát thương theo thời gian bỏ qua chặn.
- **Trùm** xuất hiện vào các đêm 5, 8 và 10 tùy theo hai bầy quái của trận. Bảng Đêm tới luôn báo trước tên trùm.
- Đêm kéo dài quá 5 phút thì bầy quái nổi điên, bỏ qua quân và lao vào Chính điện.

### Ngoại thành trong bản 27

Ban ngày, bấm **M** hoặc **Ngoại thành** ở góc trên bên phải. Chọn một trong bốn địa điểm để tướng tự đi qua cổng. Bạn cũng có thể tự điều khiển tướng đến vòng màu trên đất. Đứng yên **2 giây** trong vòng để hoàn tất chuyến đi trước khi trời tối. Nếu tướng di chuyển, thời gian sẽ tính lại. Bấm **Về thành** để tướng đi về sân.

Mỗi tướng được ghé một nơi mỗi ngày và phải đổi nơi so với hôm qua. Khi đánh lại một đêm, mỗi người được chọn lại cho ngày đó. Phần thưởng hết hiệu lực lúc bình minh.

| Hướng | Địa điểm | Phần thưởng |
| --- | --- | --- |
| Tây Bắc | Nghĩa địa | 5 lính ma xuất hiện khi trời tối, gác trước một cổng bị tấn công |
| Đông Bắc | Làng cháy | Nhà trong sân của bạn giảm 40% sát thương nhận vào, kể cả cháy lan |
| Tây Nam | Chiến trường cũ | Miễn phí món chuẩn bị tiếp theo bạn mua ở bảng Đêm tới. Cả thành được hưởng món đó. Không thể chọn nơi này nếu không còn mũi đánh cần chuẩn bị |
| Đông Nam | Nông trại | Các đội quân của bạn, kể cả quân bổ sung, thêm 25% máu tối đa trong đêm. Tướng và lính triệu hồi không nhận thưởng |

**Tin miễn phí cho cả đội** đến ngay khi tướng hoàn tất chuyến đi. Mỗi chuyến cho biết hướng đánh, loại quái, tinh anh và thêm một mũi đánh chưa rõ nếu còn. Bạn bè có thể đi cùng lúc để dò nhiều mũi. Nút dùng vàng vẫn hoạt động nếu cần tin ngay. Đêm đầu và đêm đánh lại đã biết sẵn tin.

### Chơi đông người trong bản 31

Càng đông, thành càng bị kéo giãn ra, nên phải chia nhau giữ từng mặt. Chơi một mình thì không đổi.

| | 1 người | 2 người | 3 người | 4 người |
|---|---|---|---|---|
| Mặt bị đánh thêm, từ đêm 2 (tối đa 4 mặt) | 0 | 1 | 1 | 1, từ đêm 5 là 2 |
| Mũi đánh và âm mưu thêm, từ đêm 6 | 0 | 1 mỗi loại | 1 mỗi loại | 1 mỗi loại |
| Tinh anh thêm mỗi đêm, từ đêm 3 | 0 | 1 | 2 | 3 |
| Quái và trùm đánh đau hơn | 0 | 7% | 14% | 21% |
| Máu trùm | 1 lần | 1,7 lần | 2,3 lần | 2,8 lần |

### Phần thưởng và bảng tổng kết trong bản 30

Mọi phần thưởng nằm chung một chỗ: nút **Thưởng** (phím **C**). Không còn rương, Lò ấn hay khắc ấn riêng cho tướng.

- Mỗi đêm được khoảng 2 lượt. Hạ trùm hoặc con mồi của đêm săn thì cả đội thêm 1 lượt.
- Mỗi lượt chọn **1 trong 4 thẻ**. Hạ chúa hang thì lượt kế là **1 trong 3 cổ vật** cho tướng.

| Thẻ | Tác dụng |
| --- | --- |
| Đổi chiêu | Đổi **mọi** chiêu của một đội (hoặc của tướng), luôn có được và có mất. Mỗi đội mang tối đa 3 thẻ. |
| Chiêu mới | Đội học thêm một chiêu của nghề khác. |
| Lên nghề | Tự lên bàn khi đội đã có nghề và đã nhận 3 thẻ. Hai hướng nằm cạnh nhau, chỉ chọn được một. Từ đêm 8 có nghề huyền thoại; dung hợp thì mất hẳn đội còn lại. |

Nhà sập hẳn thì đội mất, nhưng số thẻ đội đã nhận được trả lại thành lượt thưởng để chọn cho đội khác.

Sáng ra, bảng tổng kết cho biết đội nào gánh, tường vỡ vì con gì, âm mưu bị chặn ra sao và từng thứ bạn chọn đã làm được gì. Số là số đo thật trong đêm, đã trừ phần thiệt của thẻ, nên có thể âm: thẻ đó đang hại đội. Thua đêm cũng có bảng này.

### Âm mưu ngoài thành và trùm trong bản 29

Bình thường đất ngoài thành không giúp ai. Từ đêm 2, vài toán quái thợ biết lợi dụng nó. Mỗi đêm có 0 đến 2 âm mưu, rút từ 8 kiểu và không lặp lại kiểu của đêm trước. Đêm có trùm chỉ có một.

**Ban ngày** bạn thấy dấu vết lạ ở một mặt thành. Bấm vào nó trong bảng **Đêm tới** rồi chọn cách chặn:

| Cách | Giá | Cần biết trước là gì? |
| --- | --- | --- |
| Tướng ra đứng ở đó 3 giây để phá tận gốc | Mất chuyến đi ngoại thành hôm đó | Không |
| Cho một đội cận chiến mai phục: toán thợ choáng và ăn đòn đau hơn 60% | Vắng đội đó ở cổng tới khi xong việc | Có |
| Đặt bẫy, rồi ban đêm tự bấm **Giật bẫy** lúc chúng đứng đông | Vàng, miễn phí nếu có quà Chiến trường cũ | Có |
| Không làm gì, đêm xông ra đánh toán thợ | Nguy hiểm | Không |

**Ban đêm** bảng **Âm mưu đêm nay** cho thấy chúng làm tới đâu. Toán thợ cần 33 đến 45 giây và phải dừng tay khi bị đánh. Diệt hết trước khi chúng xong thì mỗi người được thưởng vàng. Chúng làm xong thì mất bẫy.

| Mặt | Âm mưu | Nếu chúng làm xong | Bẫy |
| --- | --- | --- | --- |
| Bắc | Tháp công thành | Quái đổ vào sân theo từng tốp, từ đêm 5 là quỷ khổng lồ. Cả bầy trèo theo. Đập đổ tháp thì hết. | Cháy rừng 30 giây |
| Bắc | Ổ nấm độc | Quân ở tường Bắc mất máu và yếu đi 40%, nhà phía Bắc mục dần. Phá ổ thì hết. | Cháy rừng 30 giây |
| Đông | Đắp đập xả lũ | Mất cổng Đông và nhà gần nhất (hai nhà từ đêm 5), cua tràn vào sân. | Sập cầu, quái lội suối chậm một nửa |
| Đông | Vạc độc đầu nguồn | Quân mọi mặt mất máu dần, yếu đi 25%, lính chết không được bù. Đập vạc thì hết. | Sập cầu, quái lội suối chậm một nửa |
| Nam | Pháo trên đồi | Cứ 5 giây một nhà mất 40% máu. Phá pháo thì hết. | Nổ đồi, quân mặt Nam bắn xa và đau hơn 25% |
| Nam | Trống trận | Cả bầy chạy nhanh hơn 40%, đánh nhanh hơn 80%. Đập trống thì hết. | Nổ đồi, quân mặt Nam bắn xa và đau hơn 25% |
| Tây | Đá lở | Thủng tường Tây hai bên cổng, bẹp nhà gần nhất (hai nhà từ đêm 5). | Lăn đá đè cả hẻm, lối đi chậm một nửa |
| Tây | Tổ nhện | Cứ 8 giây nở một lứa nhện to trèo qua tường. Phá tổ thì hết. | Lăn đá đè cả hẻm, lối đi chậm một nửa |

Bảng **Cần bạn quyết** chỉ nêu việc đang chờ và mở đúng bảng để bạn tự chọn. Nó không tự mua, xây hay học thứ gì.

Tám trùm có chiêu riêng và báo trước bằng vệt đỏ trên đất. Đánh đúng điểm yếu thì trùm nằm choáng, mọi đòn đau hơn 50%. Bấm tên trùm trong bảng **Đêm tới** để xem đủ chiêu và cách tránh.

| Trùm | Nó muốn gì | Điểm yếu |
| --- | --- | --- |
| Cốt Long | Quét sạch quân trên tường | Bắn đủ mạnh lúc nó bổ xuống thì nó rơi, nằm choáng 6 giây. |
| Vua Khổng Lồ | Đập tường và đưa lính của nó vào sân | Cho cận chiến và tướng đánh vào chân: đủ đòn thì nó ngã sấp 5 giây. |
| Vua Lich | Đứng xa, gọi quân đã chết của bạn dậy đánh bạn | Tướng đánh trúng lúc nó gọi hồn: nó choáng 5 giây và mất lượt gọi. |
| Nữ Hoàng Sâu | Đẻ trứng giữa sân | Vừa trồi lên nó mệt lử 4 giây, đó là lúc dồn hết chiêu. |
| Bạo Long Hỏa Ngục | Đốt từng nhà | Húc xong nó kẹt sừng vào tường 4 giây. Cuối trận nó bay: để dành đòn kéo xuống đất. |
| Chúa Tể Vực Thẳm | Nhảy bổ vào chỗ đông quân nhất | Nhảy xong kiếm cắm ngập đất, nó hở 3,5 giây. |
| Đế Vương Vực Thẳm | Săn tướng của bạn | Đánh đủ mạnh lúc nó giơ lưỡi hái thì nó khựng 4 giây. Chém hụt sau Chớp bóng nó cũng hở. |
| Chúa Rừng Bào Tử | Đứng lì ngoài tường, tự hồi máu | Dồn đòn lúc nó nở hoa: ngắt được hồi máu và nó choáng 4 giây. |

### Dò tin bằng vàng và phép nộ

Từ ngày thứ hai, vào **Đêm tới** và chọn **Dò bầy quái** để biết hướng đánh, loại quái và số tinh anh. **Dò một mũi đánh** mở từng toán đặc biệt để cả đội chọn cách chống. Giá vàng ghi ngay trên nút. Một người trả tiền, cả đội nhận tin. Nếu chưa có tin, hướng đánh lộ lúc trời tối và từng mũi đánh lộ khi xuất phát. Đêm đầu và đêm đánh lại đã có sẵn tin.

Mở **Công trình** và dành 300 vàng xây nhà tích nộ của phe mình. Quái bị hạ ban đêm giúp tích nộ khi nhà còn hoạt động. Nộ được giữ qua đêm. Khi đủ 100, nhấn **B** hoặc bấm thanh nộ, rồi chọn một mặt thành. Nhấn **B** lần nữa để đánh mặt đang sáng. Nhấn **Esc** để hủy.

| Phe | Nhà tích nộ | Phép |
| --- | --- | --- |
| Thánh Quang | Lăng Tiên Vương | Quân đoàn Tiên Vương |
| Tháp Ngà | Đài Thiên Văn | Trời sao sụp đổ |
| Chiến Cuồng | Bệ Thần Chiến Tranh | Thần chiến giáng thế |
| Rừng Thẳm | Vòng Đá Cổ | Rừng xanh nổi giận |

Phép quét ra đến 45 m ngoài tường và không cứu được khu vực sâu trong sân. Quái thường trúng phép chết ngay. Ở cấp nhà 1, 2 và 3, tinh anh và quái mũi đánh mất 50%, 65% và 80% máu tối đa. Trùm mất 10%, 14% và 18%. Quái do phép nộ hạ không tích thêm nộ. Chiêu cuối của tướng vẫn dùng **R** và tiêu hao năng lượng riêng.

Trong **Đồ hoạ và âm lượng**, bỏ chọn **Bong bóng cà khịa** để tắt lời thoại trên đầu quân và quái.

### Phím

| Phím | Việc |
| --- | --- |
| W A S D | Di chuyển tướng khi chọn kiểu điều khiển WASD |
| Lăn chuột | Thu phóng |
| Giữ chuột giữa và kéo | Kéo góc nhìn |
| Chuột trái | Chọn công trình, đặt công trình, thả chiêu |
| Chuột phải | Điều anh hùng, hoặc huỷ thao tác đang làm |
| Q W E R hoặc Q E X R | Chiêu tướng theo kiểu điều khiển đã chọn |
| B | Chọn hướng tung phép nộ |
| M | Mở hoặc đóng bảng Ngoại thành vào ban ngày |
| Giữ chuột trái vào lính hoặc cờ rồi kéo | Đưa đội đó tới chỗ thả tay |
| Space | Thổi kèn: quân cận chiến và thánh thú lao tới con trỏ, nhấn lần nữa thì về thành |
| T | Cây công nghệ |
| Esc | Huỷ hoặc đóng |

### Chơi trên điện thoại (bản 34)

Mở cùng địa chỉ như trên máy tính, ví dụ `http://<IP máy chủ>:2600` khi chung Wi-Fi, rồi xoay ngang máy. Game tự nhận màn hình cảm ứng. Muốn thử cảm ứng bằng chuột trên máy tính thì thêm `?touch` vào cuối địa chỉ.

| Muốn | Làm |
| --- | --- |
| Cho tướng đi | Chạm xuống đất, hoặc giữ và kéo để tướng chạy theo ngón tay |
| Đánh một con quái | Chạm vào nó |
| Điều một đội | Kéo cờ hoặc lính của đội tới chỗ muốn rồi thả |
| Mở bảng của đội hay nhà | Chạm vào cờ hoặc nhà |
| Tung chiêu | Chạm ô chiêu để đánh con gần nhất. Giữ và kéo ra để ngắm, kéo về ô chiêu để hủy. Chiêu tích lực thì giữ để tích, thả để bắn |
| Thổi kèn | Bấm nút kèn rồi chạm một chỗ. Bấm lần nữa để thu quân |
| Phép nộ | Bấm nút nộ rồi chọn một mặt |
| Đặt nhà | Chọn nhà, kéo tới chỗ muốn, bấm **Đặt** |
| Dời và thu phóng góc nhìn | Hai ngón tay. Bấm **Về tướng** để camera bám lại |
| Xem giải thích | Giữ lâu vào nút hoặc thẻ |

## Đồ hoạ và máy yếu

Góc trên bên phải có nút chọn Thấp, Vừa, Cao và số FPS. Mức Thấp tắt hiệu ứng Eteru, chỉ còn vòng báo phạm vi chiêu. Nếu FPS dưới 26 trong 5 giây, game tự hạ xuống Thấp một lần.

## Thử nhanh khi chỉnh game

Bật máy chủ với biến môi trường `REALM_SIEGE_CHEATS=1` thì lệnh thử được chấp nhận. Trong console trình duyệt:

```js
realmSiege.net.send({ t: 'cheat', gold: 20000, night: 7 }) // thêm vàng và nhảy tới sáng ngày 7
```

Không bật biến này thì máy chủ bỏ qua lệnh đó.

## Hiện trạng

Bốn phe Thánh Quang, Tháp Ngà, Chiến Cuồng và Rừng Thẳm cùng giữ một thành qua 10 đêm. Khi mất kết nối, vào lại bằng cùng tên để nhận lại đội của mình.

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

## Độ khó trong bản 32

- **Tập sự** trước đây quá nhẹ tới đêm 6 rồi khó dồn vào đêm 8 đến 10. Giờ ba đêm đầu như cũ, đêm 4 đến 7 khó hơn, đêm 8 đến 10 bớt gắt. Ở các mức khác, độ mạnh của quái không đổi.
- **Chính điện mất tối đa 3% máu mỗi giây**, dù bao nhiêu con cùng đánh, nên khi đầy máu có ít nhất khoảng nửa phút để đưa tướng và quân về cứu. Áp dụng cho mọi mức khó.
- Khi một mũi đánh kéo tới, dòng báo nói luôn cách chống. Khi thua, bảng kết thúc nói cách chống con đã phá Chính điện nhiều nhất.

## Lựa chọn hiện ra trong trận (bản 33)

Ban đêm, khi một lựa chọn của bạn có tác dụng, một nhãn nhỏ hiện ngay chỗ đánh, ví dụ "Đúng mặt nhà, +420 sát thương" hoặc "Khắc Dơi lửa". Đội đánh nhầm loại quái thì hiện "Không hợp đánh...", mỗi đêm nhắc một lần. Mỗi người thấy tối đa một nhãn trong 2 giây. Mã: `server/sim/live-signs.ts` và `client/src/ui/live-sign-text.ts`.
