export const roomScenes = {
  "balcony-morning": { rainImage: "/room/room-balcony-morning-rain-v1.png", image: "/room/room-balcony-morning-v1.png", label: "Đón nắng sáng · 06:00–07:00", alt: "Thành đứng ngắm cây ở ban công dưới nắng sớm trong căn phòng Nhật." },
  "balcony-evening": { rainImage: "/room/room-balcony-evening-rain-v1.png", image: "/room/room-balcony-evening-v1.png", label: "Nghỉ ở ban công · 18:00–19:00", alt: "Thành đứng ở ban công ngắm bầu trời chiều tối, căn phòng ánh vàng ấm." },
  dinner: { rainImage: "/room/room-dinner-rain-v1.png", image: "/room/room-dinner-v1.png", label: "Ăn tối · 19:00–20:00", alt: "Thành ngồi ăn tối ở bàn thấp, bên ngoài ban công trời đã tối." },
  read: { rainImage: "/room/room-read-rain-v1.png", image: "/room/room-read-v1.png", label: "Đọc sách · 20:00–23:00", alt: "Thành ngồi trên đệm đọc sách ở bàn giữa dưới ánh đèn ấm buổi tối." },
  work: { rainImage: "/room/room-work-rain-v1.png", image: "/room/room-work-flow-16x9-v1.png", label: "Cảnh làm việc", alt: "Thành ngồi làm việc bên bàn trái trong căn phòng Nhật." },
  coffee: { rainImage: "/room/room-coffee-rain-v1.png", image: "/room/room-coffee-flow-16x9-v1.png", label: "Uống cà phê · nghỉ ngơi", alt: "Thành ngồi uống cà phê ở bàn giữa trong căn phòng Nhật." },
  sleep: { rainImage: "/room/room-sleep-rain-v1.png", image: "/room/room-sleep-flow-16x9-v1.png", label: "Đang ngủ · 23:00–06:00", alt: "Thành ngủ dưới chăn xanh trong căn phòng Nhật yên tĩnh, ánh trăng ngoài ban công." },
};
export const roomPreviewOrder = ["balcony-morning", "coffee", "work", "balcony-evening", "dinner", "read", "sleep"] as const;

