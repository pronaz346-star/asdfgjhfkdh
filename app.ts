import express from "express";
import { google } from "googleapis";
import cors from "cors";

const app = express();

app.use(express.json());
app.use(cors());

// Health check for Vercel
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API Routes
app.post("/api/rsvp", async (req, res) => {
    try {
        const { firstName, lastName, email, phone } = req.body;
        const timestamp = new Date().toISOString();

        console.log("RSVP Request received");

        if (!firstName || !lastName || !email || !phone) {
            return res.status(400).json({ success: false, message: "Missing fields" });
        }

        const spreadsheetId = process.env.GOOGLE_SHEET_ID;
        const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
        let privateKey = process.env.GOOGLE_PRIVATE_KEY;

        let googleSheetsStatus = "Not configured";

        if (spreadsheetId && clientEmail && privateKey) {
            try {
                // Clean up private key
                privateKey = privateKey.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');

                if (!privateKey.includes("-----BEGIN PRIVATE KEY-----")) {
                    const cleanKey = privateKey.replace(/\s/g, '');
                    privateKey = `-----BEGIN PRIVATE KEY-----\n${cleanKey}\n-----END PRIVATE KEY-----\n`;
                }

                const auth = new google.auth.JWT({
                    email: clientEmail,
                    key: privateKey,
                    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
                });

                const sheets = google.sheets({ version: "v4", auth });
                let targetRange = process.env.GOOGLE_SHEET_RANGE || "A:E";

                // Handle sheet names with spaces
                if (targetRange.includes("!") && targetRange.includes(" ") && !targetRange.startsWith("'")) {
                    const [sheetName, range] = targetRange.split("!");
                    targetRange = `'${sheetName}'!${range}`;
                }

                await sheets.spreadsheets.values.append({
                    spreadsheetId,
                    range: targetRange,
                    valueInputOption: "USER_ENTERED",
                    requestBody: {
                        values: [[timestamp, firstName, lastName, email, phone]],
                    },
                });

                googleSheetsStatus = "Success";
            } catch (error: any) {
                console.error("Sheets Error:", error.message);
                googleSheetsStatus = `Error: ${error.message}`;
            }
        }

        return res.status(200).json({
            success: true,
            message: "RSVP received",
            debug: { googleSheets: googleSheetsStatus }
        });
    } catch (err: any) {
        console.error("RSVP Crash:", err);
        return res.status(500).json({ success: false, message: "Server error", error: err.message });
    }
});

app.get("/api/debug", (req, res) => {
    res.json({
        env: {
            hasSheetId: !!process.env.GOOGLE_SHEET_ID,
            hasEmail: !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
            hasKey: !!process.env.GOOGLE_PRIVATE_KEY,
            keyLength: process.env.GOOGLE_PRIVATE_KEY?.length,
            nodeEnv: process.env.NODE_ENV
        }
    });
});

// Global error handler
app.use((err: any, req: any, res: any, next: any) => {
    console.error("Global Error:", err);
    if (!res.headersSent) {
        res.status(500).json({
            success: false,
            message: "Server Error",
            error: err.message || "Unknown"
        });
    }
});

export default app;
