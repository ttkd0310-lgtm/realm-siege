# Nguồn tài nguyên và giấy phép

Game làm để chơi với bạn bè, không thương mại. Mọi tài nguyên lấy từ bên ngoài phải ghi vào bảng này: nguồn, giấy phép, ngày lấy, đã sửa gì. Không dùng tài nguyên rip từ game khác hoặc gói bị chia sẻ lậu.

| Tài nguyên | Dùng ở đâu | Nguồn | Giấy phép | Ngày lấy | Thay đổi |
| --- | --- | --- | --- | --- | --- |
| Eteru ThreeJS VFX (thư viện hiệu ứng) | `client/third-party/eteru-vfx.mjs`, 25 hiệu ứng chiêu | https://github.com/SunneV/Eteru-ThreeJS-VFX | Apache-2.0, bản giấy phép ở `client/third-party/ETERU-LICENSE.txt` và `ETERU-NOTICE.txt` | 2026-12-23 | Đóng gói runtime cùng 25 preset bằng `tools/build-eteru-vfx-bundle.mjs`, thêm hàm `createNamedEffect` |
| three.js 0.187.0 | Dựng hình 3D | https://github.com/mrdoob/three.js | MIT | 2026-12-23 | Không |
| ws 8.22.0 | WebSocket phía máy chủ | https://github.com/websockets/ws | MIT | 2026-12-23 | Không |
| esbuild 0.25.12 | Đóng gói client | https://github.com/evanw/esbuild | MIT | 2026-12-23 | Không |

Hình quân, thánh thú, trùm, công trình, thành và địa hình đều dựng bằng mã trong `client/src`, không dùng tệp hình hay model bên ngoài. Âm thanh và nhạc cũng tổng hợp bằng mã trong `client/src/audio`, không dùng tệp âm thanh. Vì vậy hiện chưa có tài nguyên nào thuộc diện cấm thương mại.

## Dựng lại gói Eteru

Gói hiệu ứng được tạo từ mã nguồn Eteru, không sửa tay:

1. Clone https://github.com/SunneV/Eteru-ThreeJS-VFX và chạy `npm install` trong đó.
2. Sửa đường dẫn `repo` trong `tools/build-eteru-vfx-bundle.mjs` trỏ tới thư mục vừa clone.
3. Chạy `node tools/build-eteru-vfx-bundle.mjs`.

Danh sách preset và mã số của chúng nằm trong bảng `PRESETS` của script đó. Muốn đổi hình một chiêu thì đổi mã số preset rồi dựng lại; bán kính gốc của từng preset khai trong `NATIVE_RADIUS` ở `client/src/vfx-manager.ts`.
