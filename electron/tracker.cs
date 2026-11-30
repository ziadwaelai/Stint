// stint-tracker.exe: prints the foreground window + idle seconds as one JSON line every 2 seconds.
// Build: csc /nologo /optimize+ /out:electron\bin\stint-tracker.exe electron\tracker.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class FnTracker
{
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [StructLayout(LayoutKind.Sequential)] struct LII { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII p);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder name, ref int size);

    const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
    static readonly Dictionary<string, string> Descriptions = new Dictionary<string, string>();

    static string Esc(string s)
    {
        var b = new StringBuilder(s.Length + 8);
        foreach (char c in s)
        {
            switch (c)
            {
                case '"': b.Append("\\\""); break;
                case '\\': b.Append("\\\\"); break;
                case '\n': b.Append("\\n"); break;
                case '\r': b.Append("\\r"); break;
                case '\t': b.Append("\\t"); break;
                default:
                    if (c < 0x20) b.AppendFormat("\\u{0:x4}", (int)c); else b.Append(c);
                    break;
            }
        }
        return b.ToString();
    }

    static int Main(string[] args)
    {
        int interval = 2000;
        if (args.Length > 0) int.TryParse(args[0], out interval);
        var stdout = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
        stdout.AutoFlush = true;
        var titleBuf = new StringBuilder(512);
        var pathBuf = new StringBuilder(1024);

        while (true)
        {
            string title = "", name = "", desc = "";
            IntPtr h = GetForegroundWindow();
            if (h != IntPtr.Zero)
            {
                titleBuf.Clear();
                GetWindowText(h, titleBuf, titleBuf.Capacity);
                title = titleBuf.ToString();
                uint pid;
                GetWindowThreadProcessId(h, out pid);
                IntPtr ph = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
                if (ph != IntPtr.Zero)
                {
                    pathBuf.Clear();
                    int size = pathBuf.Capacity;
                    if (QueryFullProcessImageName(ph, 0, pathBuf, ref size))
                    {
                        string full = pathBuf.ToString();
                        name = Path.GetFileNameWithoutExtension(full);
                        if (!Descriptions.TryGetValue(full, out desc))
                        {
                            try { desc = FileVersionInfo.GetVersionInfo(full).FileDescription ?? ""; }
                            catch { desc = ""; }
                            Descriptions[full] = desc;
                        }
                    }
                    CloseHandle(ph);
                }
            }

            var lii = new LII();
            lii.cbSize = (uint)Marshal.SizeOf(typeof(LII));
            GetLastInputInfo(ref lii);
            uint idle = ((uint)Environment.TickCount - lii.dwTime) / 1000;

            try
            {
                stdout.WriteLine("{\"t\":\"" + Esc(title) + "\",\"p\":\"" + Esc(name) + "\",\"d\":\"" + Esc(desc) + "\",\"i\":" + idle + "}");
            }
            catch
            {
                return 0; // the app closed the pipe: exit quietly
            }
            Thread.Sleep(interval);
        }
    }
}
