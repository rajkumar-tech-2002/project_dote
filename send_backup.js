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
    const isZip = filePath.endsWith(".zip");
    const isSql = filePath.endsWith(".sql");
    const isGzip = filePath.endsWith(".gz");
    const isZipPart = filePath.includes(".zip.part.");
    
    let subject = "DOTE Portal FULL ENCRYPTED Backup - " + new Date().toLocaleDateString() + " " + partInfo;
    let text = "Please find attached an encrypted part " + partInfo + " of the full DOTE backup.\n\nPassword to decrypt: dote2026\n\nTo restore:\n1. Download all parts\n2. Combine them: cat dote_full_backup_*.part.* > backup.enc\n3. Decrypt: openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:dote2026 -in backup.enc -out backup.tar.gz";

    if (isZipPart) {
        subject = "DOTE Full Backup (ZIP Part) - " + new Date().toLocaleDateString() + " " + partInfo;
        text = "Please find attached part " + partInfo + " of the DOTE Full Backup (containing Code + Uploads + Database).\n\n" +
               "This is a standard ZIP file split into parts to bypass email size limits. No encryption is used!\n\n" +
               "To combine and open on Windows:\n" +
               "1. Download all parts into the same folder on your computer.\n" +
               "2. Open Command Prompt (cmd) in that folder and run:\n" +
               "   copy /b dote_backup_*.part.* backup.zip\n" +
               "3. Double-click the resulting 'backup.zip' file to extract everything instantly!\n\n" +
               "To combine and open on Mac / Linux:\n" +
               "1. Open Terminal in the downloads folder and run:\n" +
               "   cat dote_backup_*.part.* > backup.zip\n" +
               "2. Double-click 'backup.zip' to unzip.";
    } else if (isZip) {
        subject = "DOTE Database Backup (ZIP) - " + new Date().toLocaleDateString();
        text = "Please find attached the database backup of the DOTE Portal as a standard ZIP file.\n\nTo open:\nSimply double-click the attached .zip file on your computer to extract the plain .sql file.\n\nTo restore:\nImport the extracted .sql file directly into your database.";
    } else if (isSql) {
        subject = "DOTE Database Backup (SQL) - " + new Date().toLocaleDateString();
        text = "Please find attached the database backup of the DOTE Portal as a plain SQL file.\n\nTo open:\nYou can open this .sql file directly with Notepad or any text editor on any computer.\n\nTo restore:\nImport this .sql file directly into your database.";
    } else if (isGzip) {
        subject = "DOTE Database Backup (GZIP) - " + new Date().toLocaleDateString();
        text = "Please find attached the compressed database backup of the DOTE Portal.\n\nTo restore:\n1. Decompress: gzip -d " + path.basename(filePath) + "\n2. Import the resulting SQL file into your database.";
    }

    const mailOptions = {
        from: "\"DOTE Backup Service\" <tnpolyadmission@gmail.com>",
        to: "serveraids0@gmail.com, prawinkumar2k4@gmail.com, rajkumaranbazhagan98@gmail.com",
        subject,
        text,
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
