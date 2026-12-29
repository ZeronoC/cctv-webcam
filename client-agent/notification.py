import threading
import tkinter as tk


def _run_toast(title: str, message: str, duration_ms: int = 5000):
    try:
        root = tk.Tk()
        root.overrideredirect(True)
        root.attributes("-topmost", True)
        try:
            root.attributes("-alpha", 0.96)
        except Exception:
            pass

        width = 390
        height = 104
        screen_w = root.winfo_screenwidth()
        screen_h = root.winfo_screenheight()
        x = max(12, screen_w - width - 20)
        y = max(12, screen_h - height - 62)
        root.geometry(f"{width}x{height}+{x}+{y}")
        root.configure(bg="#06b6d4")

        outer = tk.Frame(root, bg="#0f172a", padx=14, pady=12)
        outer.place(x=2, y=2, width=width - 4, height=height - 4)

        header = tk.Frame(outer, bg="#0f172a")
        header.pack(fill="x")

        dot = tk.Canvas(header, width=10, height=10, bg="#0f172a", highlightthickness=0)
        dot.create_oval(1, 1, 9, 9, fill="#10b981", outline="")
        dot.pack(side="left", padx=(0, 8))

        lbl_title = tk.Label(
            header,
            text=title,
            bg="#0f172a",
            fg="#38bdf8",
            font=("Segoe UI", 10, "bold"),
            anchor="w",
        )
        lbl_title.pack(side="left", fill="x", expand=True)

        lbl_sec = tk.Label(
            header,
            text="5d",
            bg="#0f172a",
            fg="#64748b",
            font=("Segoe UI", 8),
        )
        lbl_sec.pack(side="right")

        lbl_msg = tk.Label(
            outer,
            text=message,
            bg="#0f172a",
            fg="#f1f5f9",
            font=("Segoe UI", 9),
            justify="left",
            wraplength=width - 36,
            anchor="w",
        )
        lbl_msg.pack(fill="x", pady=(6, 8))

        # Progress bar tipis 5 detik
        bar_bg = tk.Canvas(outer, height=4, bg="#1e293b", highlightthickness=0)
        bar_bg.pack(fill="x", side="bottom")
        bar_fill = bar_bg.create_rectangle(0, 0, width - 32, 4, fill="#06b6d4", outline="")

        steps = 50
        step_ms = max(20, duration_ms // steps)
        state = {"i": 0}

        def tick():
            state["i"] += 1
            remaining_ratio = max(0.0, 1.0 - (state["i"] / steps))
            rem_sec = max(1, int(round((duration_ms * remaining_ratio) / 1000.0)))
            lbl_sec.config(text=f"{rem_sec}d")
            bar_bg.coords(bar_fill, 0, 0, int((width - 32) * remaining_ratio), 4)
            if state["i"] >= steps:
                root.destroy()
            else:
                root.after(step_ms, tick)

        root.after(step_ms, tick)
        root.mainloop()
    except Exception as exc:
        print(f"[Notifikasi] Gagal menampilkan popup: {exc}")


def show_monitoring_notification(device_name: str = "", blocking: bool = False):
    """
    Menampilkan notifikasi 'Komputer ini dipantau' tepat selama 5 detik lalu hilang otomatis.
    """
    title = "Komputer Ini Dipantau"
    suffix = f" ({device_name})" if device_name else ""
    message = f"Perangkat ini{suffix} terhubung dengan sistem pemantauan Tim IT SMK Mekarwangi Cibinong."

    if blocking:
        _run_toast(title, message, duration_ms=5000)
    else:
        t = threading.Thread(target=_run_toast, args=(title, message, 5000), daemon=True)
        t.start()
