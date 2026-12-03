# AGY MagicZ

Tiếng Việt | [English](README.en.md)

Bản dựng Antigravity độc lập dành riêng cho **MagicZ** (Windows x64, macOS Apple Silicon / Intel và Linux x64) với toàn bộ giao diện quản lý được Việt hóa, hỗ trợ thêm mô hình tương thích OpenAI, đăng nhập **MagicZ ChatGPT**, và chuyển đổi nhiều tài khoản Google / ChatGPT thủ công.

Ứng dụng sử dụng định danh riêng (`com.local.agy-magicz`), thư mục dữ liệu riêng (`AGY MagicZ`), kho thông tin xác thực riêng (`agy-mgz-001`) và giao thức callback `agy-magicz://` nên hoàn toàn độc lập, không ghi đè lên cấu hình hay phiên làm việc của Antigravity gốc hoặc AGY Lab.

> **Dự án không chính thức.** AGY MagicZ phát triển dựa trên mã nguồn mở [agy-lab](https://github.com/Fanch-hui/agy-lab) (MIT License), không liên kết với Google, Antigravity hay OpenAI. Kho mã nguồn chỉ chứa script dựng và phần mở rộng cục bộ — không phân phối tệp thực thi Antigravity, `app.asar` hay Electron dựng sẵn.

## Tính năng chính

- **Việt hóa giao diện & thông báo**: Cửa sổ **Tài khoản & Kết nối Mô hình**, menu khay hệ thống, hộp thoại hệ thống và toàn bộ thông báo lỗi được chuyển sang tiếng Việt.
- **Kết nối mô hình bên thứ ba**: Hỗ trợ endpoint tương thích OpenAI (Chat Completions `/chat/completions` và Responses `/responses`), chỉnh kích thước ngữ cảnh, tùy chỉnh các mức suy luận (`reasoning_effort`) và kiểm tra công cụ (`Kiểm tra hội thoại` / `Kiểm tra công cụ`).
- **MagicZ ChatGPT**: Đăng nhập tài khoản ChatGPT qua trình duyệt, lấy danh sách mô hình và chuyển đổi giữa nhiều tài khoản ChatGPT.
- **Đa tài khoản Google**: Lưu, nhập Refresh Token và chuyển đổi giữa nhiều tài khoản Google ngay trong **Tài khoản & Kết nối Mô hình**.
- **Đồng bộ lịch sử & Rules/Skills**: Chia sẻ global rules/Skills qua symlink với bản gốc và tùy chọn chế độ lịch sử hội thoại **Độc lập** hoặc **Đồng bộ**.

## Hướng dẫn tự dựng (Local Build)

Yêu cầu: **Python 3.11+**, **Node.js 22.12+**, và `@electron/asar` (trên macOS cần thêm Xcode Command Line Tools).

1. Cài đặt công cụ đóng gói tại thư mục gốc:
   ```sh
   npm install
   ```
2. Tải gói Electron zip tương ứng hệ điều hành và `SHASUMS256.txt` từ trang phát hành [Electron 44.9.1](https://github.com/electron/electron/releases/tag/v44.9.1), đặt vào `build/source/` và đổi tên tệp checksum thành `electron-44.9.1-SHASUMS256.txt`.
3. Chạy lệnh dựng cho nền tảng tương ứng:

### Windows x64

Yêu cầu đã cài Antigravity bản chính thức **2.35.1, 2.35.2 hoặc 2.36.0**. Kết quả xuất ra tại `dist\AGY MagicZ\`:

```powershell
python scripts\build_app.py --source "$env:LOCALAPPDATA\Programs\antigravity"
```

### macOS (Apple Silicon / Intel)

```sh
python3 scripts/build_app.py --source /Applications/Antigravity.app
```

### Linux x64

```sh
python3 scripts/build_app.py --source build/source/Antigravity-x64
```

## Ghi nhận nguồn

- Dựa trên dự án mã nguồn mở [agy-lab](https://github.com/Fanch-hui/agy-lab) của tác giả **Fanch-hui** (giấy phép MIT, xem [LICENSE](LICENSE)).
