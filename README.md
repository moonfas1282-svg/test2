# EngLearn 📚

App học tiếng Anh (hoặc bất kỳ ngôn ngữ nào) **offline hoàn toàn**, tự tạo khóa học từ file Excel. React Native / Expo.

## Tính năng

- **Đa khóa học**: up nhiều file Excel → nhiều khóa, mỗi khóa đặt tên + icon + màu riêng
- **Active / Inactive**: tắt khóa tạm thời (giữ nguyên tiến độ), bật lại học tiếp
- **Offline 100%**: data + tiến độ + lịch ôn đều nằm trong máy (SQLite), không cần mạng, không cần đăng nhập
- **Spaced repetition** (SM-2 rút gọn kiểu Anki): tự hẹn lịch ôn theo chu kỳ 1→3→7→14→30 ngày
- **Cơ chế học nhiều bước**: gặp từ → nghe chọn nghĩa → ghép câu → kiểm tra
- **Phát âm**: đọc to tiếng Anh bằng TTS on-device (expo-speech), không cần file audio
- **Nhắc nhở local**: 3 nhịp/ngày (sáng học, chiều ôn, tối nhắc nếu quên), tự đặt lịch offline
- **Backup**: export/import toàn bộ tiến độ ra file JSON để chống mất khi đổi máy

> Bản này **không có** phần ghi âm giọng đọc (theo yêu cầu).

## Cài đặt & chạy thử (máy bro)

```bash
npm install
npx expo start
```

Vì app dùng SQLite + Notification nên **không chạy được trên Expo Go**. Phải dùng dev build:

```bash
npx expo prebuild
npx expo run:android   # cần Android Studio + emulator/máy thật
```

## Build APK — 2 cách

### Cách A: GitHub Actions build sẵn trên cloud (khuyên dùng, không cần cài gì)

1. Đẩy code lên GitHub (xem dưới)
2. Vào tab **Actions** trên repo
3. Chọn workflow **"Build APK (Local - no EAS account needed)"** → bấm **Run workflow**
4. Đợi ~15-20 phút, APK nằm ở mục **Artifacts** của lần chạy đó → tải về cài

Cách này **không cần tài khoản Expo trả phí**, build thẳng trên máy ảo GitHub.

### Cách B: EAS Build (Expo cloud)

Cần tài khoản Expo (có gói free):

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

Nếu muốn tự động build mỗi lần push: thêm secret `EXPO_TOKEN` vào repo (Settings → Secrets → Actions), workflow `build.yml` sẽ lo phần còn lại.

## Đẩy lên GitHub

```bash
cd EngLearn
git init
git add .
git commit -m "EngLearn v1.0"
git branch -M main
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

## Format file Excel

Mỗi file = 1 khóa học. Cần **2 sheet**:

### Sheet `TuVung`
| topic | week | word | phonetic | meaning_vi | example_en | example_vi | type |
|-------|------|------|----------|------------|------------|------------|------|

Bắt buộc: `topic`, `week`, `word`, `meaning_vi`. Còn lại để trống vẫn chạy.

### Sheet `MauCau`
| topic | week | sentence_en | sentence_vi | pattern | variation_1 | variation_2 | variation_3 |
|-------|------|-------------|-------------|---------|-------------|-------------|-------------|

Bắt buộc: `sentence_en`. Sheet này có thể bỏ trống cả sheet nếu chưa có câu.

> Dùng đúng file mẫu `KhoTuVung_Mau.xlsx`. Nhớ **xóa các dòng ví dụ** trước khi up. Sheet `HuongDan` (nếu có) sẽ được app bỏ qua.

## Kiến trúc

```
app/                    # màn hình (expo-router)
  _layout.js            # khởi tạo DB + notification
  index.js              # danh sách khóa học
  import.js             # up Excel → tạo khóa
  course/[id].js        # dashboard 1 khóa (hôm nay, lộ trình tuần)
  study/[id].js         # bài học nhiều bước
  review/[id].js        # ôn tập spaced repetition
  settings.js           # nhắc nhở + backup

src/
  db/
    schema.js           # bảng SQLite
    courses.js          # CRUD khóa, active/inactive
    importer.js         # đọc & validate Excel
    study.js            # lấy bài, lưu kết quả, tạo quiz
    srs.js              # thuật toán spaced repetition
    backup.js           # export/import JSON
    notifications.js    # nhắc local
  components/UI.js       # nút, card, vòng tròn tiến độ
  theme.js, tts.js
```

## Lưu ý quan trọng

- **Tiến độ nằm trong máy** — gỡ app hoặc đổi điện thoại sẽ mất. Dùng **Export** trong Cài đặt để backup định kỳ.
- **Cập nhật kho từ** = sửa Excel rồi tạo khóa mới (bản này chưa merge vào khóa cũ).
- Notification + SQLite cần **prebuild/dev build**, không chạy trên Expo Go.
