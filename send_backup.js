const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");

const FILE_OR_DIR = process.argv[2];
if (!FILE_OR_DIR || !fs.existsSync(FILE_OR_DIR)) {
    console.error("Usage: node send_backup.js <path>");
    process.exit(1);
}

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user: "tnpolyadmission@gmail.com",
        pass: "zuoh rurt hnmx traa"
    }
});

async function sendFile(filePath, partInfo = "") {
    const isGzip = filePath.endsWith(".gz");
    const mailOptions = {
        from: "\"DOTE Backup Service\" <tnpolyadmission@gmail.com>",
        to: "serveraids0@gmail.com, prawinkumar2k4@gmail.com, rajkumaranbazhagan98@gmail.com",
        subject: isGzip 
            ? "DOTE Database Backup - " + new Date().toLocaleDateString()
            : "DOTE Portal FULL ENCRYPTED Backup - " + new Date().toLocaleDateString() + " " + partInfo,
        text: isGzip
            ? "Please find attached the compressed database backup of the DOTE Portal.\n\nTo restore:\n1. Decompress: gzip -d " + path.basename(filePath) + "\n2. Import the resulting SQL file into your database."
            : "Please find attached an encrypted part " + partInfo + " of the full DOTE backup.\n\nPassword to decrypt: dote2026\n\nTo restore:\n1. Download all parts\n2. Combine them: cat dote_full_backup_*.part.* > backup.enc\n3. Decrypt: openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:dote2026 -in backup.enc -out backup.tar.gz",
        attachments: [
            {
                filename: path.basename(filePath),
                path: filePath
            }
        ]
    };

    console.log("📤 Sending " + path.basename(filePath) + "...");
    return new Promise((resolve, reject) => {
        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                console.error("❌ Error sending " + filePath + ":", error);
                reject(error);
            } else {
                console.log("✅ Sent: " + info.messageId);
                resolve(info);
            }
        });
    });
}

async function run() {
    try {
        if (fs.lstatSync(FILE_OR_DIR).isDirectory()) {
            const files = fs.readdirSync(FILE_OR_DIR).filter(f => f.includes(".part.")).sort();
            console.log("Found " + files.length + " encrypted parts to send.");
            for (let i = 0; i < files.length; i++) {
                await sendFile(path.join(FILE_OR_DIR, files[i]), "(Part " + (i + 1) + " of " + files.length + ")");
                await new Promise(r => setTimeout(r, 2000));
            }
        } else {
            await sendFile(FILE_OR_DIR);
        }
        console.log("🏁 Backup files sent successfully!");
    } catch (err) {
        console.error("💥 Execution failed:", err);
        process.exit(1);
    }
}

run();
