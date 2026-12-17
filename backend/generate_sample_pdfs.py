"""Generate sample technical troubleshooting PDFs in knowledge_base/ for RAG testing.

All generated documents are clearly marked as SAMPLE TEST DATA for FixMate AI
development and academic evaluation, not official manufacturer documentation.
"""

from pathlib import Path
from fpdf import FPDF

BASE_KB = Path(__file__).resolve().parent.parent / "knowledge_base"

DOCUMENTS = [
    {
        "category": "computer",
        "filename": "sample_computer_troubleshooting_guide.pdf",
        "title": "Sample Computer & Laptop Troubleshooting Guide",
        "sections": [
            (
                "1. Slow Laptop Performance & High Disk / CPU Usage",
                [
                    "Symptom: Windows or macOS laptop takes several minutes to boot, apps lag when switching windows, and cooling fans spin loudly.",
                    "Possible Causes: Excessive startup applications, background OS indexing or updates, thermal throttling from dust-blocked vents, or less than 15% free SSD storage.",
                    "Step 1: Open Task Manager (Ctrl+Shift+Esc on Windows) or Activity Monitor (macOS) and sort processes by CPU, Memory, and Disk usage to identify heavy background tasks.",
                    "Step 2: Disable unnecessary Startup apps in Settings -> Apps -> Startup so they do not launch automatically at sign-in.",
                    "Step 3: Free up at least 15% of SSD capacity by clearing temporary files and emptying the Recycle Bin / Trash.",
                    "Step 4: Place the laptop on a hard flat surface so intake vents are unobstructed. Use short bursts of compressed air on exterior vents while the laptop is powered off.",
                    "Safety Warning: Never open a laptop power brick or touch internal motherboard components while plugged into AC power or with the battery connected.",
                ],
            ),
            (
                "2. Blue Screen of Death (BSOD) & Unexpected Reboots",
                [
                    "Symptom: Windows displays a blue stop-code screen (such as CRITICAL_PROCESS_DIED or VIDEO_TDR_FAILURE) and restarts automatically.",
                    "Possible Causes: Recently installed incompatible device driver, corrupted system files, failing RAM module, or overheating.",
                    "Step 1: Note the exact Stop Code displayed at the bottom of the screen before rebooting.",
                    "Step 2: Boot into Windows Safe Mode if crashes repeat immediately after login, then roll back any recently updated GPU or chipset driver in Device Manager.",
                    "Step 3: Open an elevated Command Prompt and run 'sfc /scannow' to verify and repair protected Windows system files.",
                    "Step 4: Run Windows Memory Diagnostic to verify RAM stability if random crashes persist.",
                ],
            ),
            (
                "3. Laptop Trackpad (Touchpad) or Keyboard Not Working",
                [
                    "Symptom: Laptop built-in trackpad/touchpad cursor does not move, clicks do not register, or keyboard keys stop responding.",
                    "Possible Causes: Accidental Fn+Touchpad disable shortcut, Touchpad disabled in OS Settings, outdated I2C HID / Synaptics / ELAN driver, or external mouse auto-disable setting.",
                    "Step 1: Check the top function row (F1-F12) for a touchpad-lock icon and press Fn + that key (common on Lenovo, HP, ASUS, Acer, and Dell laptops).",
                    "Step 2: Open Settings -> Bluetooth & devices -> Touchpad (Windows) or System Settings -> Trackpad (macOS) and ensure the Touchpad toggle is turned On, and uncheck 'Leave touchpad on when a mouse is connected' if needed.",
                    "Step 3: Plug in an external USB mouse temporarily, open Device Manager -> Human Interface Devices and Mice and other pointing devices, right-click the Touchpad / I2C HID Device, and select Enable or Update driver (or Uninstall device and restart to reinstall automatically).",
                    "Step 4: Perform a hard power reset by shutting down completely, unplugging the charger, holding the power button for 15 seconds, and booting back up.",
                    "Safety Warning: Do not pry off laptop keycaps or open the bottom chassis while connected to AC power; if liquid was spilled on the trackpad or keyboard, power off immediately and seek authorized service.",
                ],
            ),
            (
                "4. Laptop Black Screen, No Audio, or USB Port Not Recognized",
                [
                    "Symptom: Screen stays black after waking from sleep, speakers produce no sound, or USB flash drives are not detected.",
                    "Step 1: For a black screen with power LEDs on, press Win + Ctrl + Shift + B on Windows to reset the graphics driver cleanly.",
                    "Step 2: For missing audio, click the speaker icon in the taskbar to verify the correct output device is selected and run the Audio Troubleshooter.",
                    "Step 3: For unrecognized USB devices, test a different USB port directly on the laptop (bypassing unpowered hubs) and update Universal Serial Bus controllers in Device Manager.",
                ],
            ),
        ],
    },
    {
        "category": "network",
        "filename": "sample_network_wifi_troubleshooting_guide.pdf",
        "title": "Sample Network & Wi-Fi Connectivity Troubleshooting Guide",
        "sections": [
            (
                "1. Wi-Fi Connected Without Internet Access",
                [
                    "Symptom: Laptop or smartphone shows connected to the Wi-Fi SSID, but websites fail to load and show ERR_INTERNET_DISCONNECTED or No Internet.",
                    "Possible Causes: Stale local DNS cache, expired or conflicting DHCP IP lease, ISP outage, or router WAN session hang.",
                    "Step 1: Check whether other devices on the same Wi-Fi network can open websites. If all devices fail, the issue is with the router or ISP.",
                    "Step 2: Power-cycle the modem and router by unplugging power for 30 seconds, reconnecting the modem first, waiting 60 seconds, then powering on the router.",
                    "Step 3: On Windows, open Command Prompt and run 'ipconfig /flushdns', 'ipconfig /release', and 'ipconfig /renew' to obtain a fresh IP lease.",
                    "Step 4: Switch IPv4 DNS settings to reliable public resolvers such as 1.1.1.1 (Cloudflare) or 8.8.8.8 (Google) to bypass unresponsive ISP DNS servers.",
                ],
            ),
            (
                "2. Frequent Wi-Fi Drops & DNS_PROBE_FINISHED_NXDOMAIN",
                [
                    "Symptom: Wi-Fi disconnects every few minutes, or Chrome reports DNS_PROBE_FINISHED_NXDOMAIN.",
                    "Possible Causes: Wi-Fi adapter power-saving sleep policy, 2.4 GHz channel interference, or stale browser DNS cache.",
                    "Step 1: In Device Manager -> Network Adapters -> Properties -> Power Management, uncheck 'Allow the computer to turn off this device to save power'.",
                    "Step 2: Prefer the 5 GHz Wi-Fi band when close to the router to avoid interference from Bluetooth and neighboring 2.4 GHz networks.",
                    "Step 3: For DNS_PROBE_FINISHED_NXDOMAIN, verify the website URL spelling, flush OS DNS cache, and restart the DNS Client service or browser.",
                ],
            ),
        ],
    },
    {
        "category": "printer",
        "filename": "sample_printer_troubleshooting_guide.pdf",
        "title": "Sample Printer Troubleshooting Guide",
        "sections": [
            (
                "1. Wireless Printer Showing Offline Status",
                [
                    "Symptom: Printer is powered on and connected to Wi-Fi, yet computer displays 'Printer Offline' and refuses to print.",
                    "Possible Causes: Router assigned a new dynamic IP address to the printer, 'Use Printer Offline' setting enabled, or Windows WSD port communication timeout.",
                    "Step 1: Open Settings -> Bluetooth & Devices -> Printers & Scanners, open the print queue, click the Printer menu, and ensure 'Use Printer Offline' and 'Pause Printing' are unchecked.",
                    "Step 2: Print a Network Configuration page from the printer control panel to confirm its current IPv4 address and Wi-Fi signal.",
                    "Step 3: Add the printer using a Standard TCP/IP Port with its IPv4 address rather than an automatic WSD port.",
                    "Tip: Assign a static DHCP IP reservation for the printer in your router settings so its address does not change after reboots.",
                ],
            ),
            (
                "2. Stuck Print Queue, Spooler Error 0x0000011b & Paper Jams",
                [
                    "Symptom: Print jobs remain stuck in 'Deleting' or 'Spooling', Windows shared printing throws 0x0000011b, or paper jam alerts repeat.",
                    "Step 1: Open Services (services.msc), stop 'Print Spooler', clear stuck files inside C:\\Windows\\System32\\spool\\PRINTERS, and restart 'Print Spooler'.",
                    "Step 2: For error 0x0000011b on shared Windows printers, install the latest Windows updates on both host and client, or connect directly via the printer's TCP/IP address.",
                    "Step 3: For false paper jam alerts, power off and unplug the printer, open the rear access door gently, inspect for tiny torn paper scraps, and align tray paper guides.",
                    "Safety Warning: Let fuser rollers inside laser printers cool down for at least 15 minutes before reaching inside to remove jammed paper.",
                ],
            ),
        ],
    },
    {
        "category": "mobile",
        "filename": "sample_mobile_troubleshooting_guide.pdf",
        "title": "Sample Mobile Device Troubleshooting Guide",
        "sections": [
            (
                "1. Smartphone Overheating & Rapid Battery Drain",
                [
                    "Symptom: Android or iPhone device becomes noticeably warm during light usage and battery drops rapidly.",
                    "Possible Causes: Background app refresh loop, poor cellular reception boosting modem power, high screen brightness, or charging while running heavy apps.",
                    "Step 1: Open Settings -> Battery to inspect which apps consumed the most power over the past 24 hours, and restrict background battery usage for non-essential apps.",
                    "Step 2: Remove thick protective cases temporarily while fast-charging and avoid direct sunlight.",
                    "Step 3: Enable Adaptive Brightness and toggle Airplane Mode briefly if cellular signal is stuck searching.",
                    "Safety Warning: If a phone battery appears swollen or emits a chemical odor, stop charging immediately, power off the device, and take it to an authorized service center.",
                ],
            ),
            (
                "2. App Crashes, Bluetooth Pairing & Storage Full Alerts",
                [
                    "Symptom: Mobile apps close immediately on launch, Bluetooth earbuds fail to pair, or storage appears full after deleting photos.",
                    "Step 1: Clear the cache of crashing apps (Android: Settings -> Apps -> Storage -> Clear Cache) and update Android System WebView and OS patches.",
                    "Step 2: For Bluetooth failures, select 'Forget This Device', toggle Bluetooth off and on, restart earbuds into pairing mode, and re-pair.",
                    "Step 3: Empty the 'Recently Deleted' / Trash folders inside Photos and Files apps, as deleted media counts toward storage until permanently purged.",
                ],
            ),
        ],
    },
    {
        "category": "software",
        "filename": "sample_software_troubleshooting_guide.pdf",
        "title": "Sample Software Application Troubleshooting Guide",
        "sections": [
            (
                "1. Application Freezing & VCRUNTIME140.dll Missing Errors",
                [
                    "Symptom: Desktop application hangs with 'Not Responding' or fails to launch with 'VCRUNTIME140.dll was not found'.",
                    "Possible Causes: Missing Microsoft Visual C++ Redistributable runtime, corrupted user configuration cache, or hung zombie background process.",
                    "Step 1: Open Task Manager (Ctrl+Shift+Esc), end any lingering instances of the application, and try relaunching.",
                    "Step 2: For VCRUNTIME140.dll or MSVCP140.dll errors, download and install the official Microsoft Visual C++ Redistributable (both x64 and x86 packages) from learn.microsoft.com, then restart.",
                    "Step 3: Never download standalone .dll files from unofficial third-party websites, as they may be outdated or unsafe.",
                    "Step 4: If a browser or app freezes repeatedly, disable recently added extensions/plugins and test in Safe Mode.",
                ],
            ),
        ],
    },
    {
        "category": "programming",
        "filename": "sample_programming_errors_guide.pdf",
        "title": "Sample Programming & Developer Errors Guide",
        "sections": [
            (
                "1. Python ModuleNotFoundError & Virtual Environment Mismatch",
                [
                    "Symptom: Running a Python script produces 'ModuleNotFoundError: No module named fastapi' even after running pip install.",
                    "Possible Causes: Package was installed in the global Python environment while the script runs inside a virtual environment (.venv), or vice versa.",
                    "Step 1: Verify which Python binary is executing by running 'where python' (Windows) or 'which python' (macOS/Linux).",
                    "Step 2: Activate your project virtual environment (.venv\\Scripts\\activate on Windows) and install packages using 'python -m pip install -r requirements.txt'.",
                    "Step 3: In VS Code, open Command Palette -> 'Python: Select Interpreter' and pick the interpreter inside .venv.",
                ],
            ),
            (
                "2. FastAPI CORS Policy Error & React Native Metro Cache",
                [
                    "Symptom: Frontend fetch or Axios request fails with 'blocked by CORS policy', or Expo Metro bundler reports 'Unable to resolve module'.",
                    "Step 1: In FastAPI, import CORSMiddleware from fastapi.middleware.cors and register allowed frontend origins before mounting routers.",
                    "Step 2: Avoid pairing allow_credentials=True with allow_origins=['*'] in production; specify explicit origins.",
                    "Step 3: For React Native / Expo Metro module resolution errors after installing packages, run 'npx expo start -c' to clear the Metro transform cache.",
                ],
            ),
        ],
    },
]


def _ascii_safe(text: str) -> str:
    return (
        text.replace("’", "'")
        .replace("“", '"')
        .replace("”", '"')
        .replace("–", "-")
        .replace("—", "-")
    )


def generate_all_pdfs() -> None:
    for doc in DOCUMENTS:
        out_dir = BASE_KB / doc["category"]
        out_dir.mkdir(parents=True, exist_ok=True)
        out_path = out_dir / doc["filename"]

        pdf = FPDF()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()

        # Banner clearly identifying sample test data
        pdf.set_font("Helvetica", "B", 10)
        pdf.set_text_color(180, 40, 40)
        pdf.multi_cell(
            0,
            6,
            "SAMPLE TEST DATA - FOR FIXMATE AI DEVELOPMENT & ACADEMIC TESTING ONLY (NOT OFFICIAL VENDOR DOCUMENTATION)",
        )
        pdf.ln(3)

        pdf.set_font("Helvetica", "B", 16)
        pdf.set_text_color(16, 28, 61)
        pdf.multi_cell(0, 8, _ascii_safe(doc["title"]))
        pdf.ln(4)

        for section_title, paragraphs in doc["sections"]:
            pdf.set_font("Helvetica", "B", 12)
            pdf.set_text_color(30, 70, 160)
            pdf.multi_cell(0, 7, _ascii_safe(section_title))
            pdf.ln(1)

            pdf.set_font("Helvetica", "", 10.5)
            pdf.set_text_color(30, 35, 45)
            for para in paragraphs:
                pdf.multi_cell(0, 5.5, _ascii_safe(para))
                pdf.ln(1.5)
            pdf.ln(3)

        pdf.output(str(out_path))
        print(f"Generated: {out_path}")


if __name__ == "__main__":
    generate_all_pdfs()
