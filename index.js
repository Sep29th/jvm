#!/usr/bin/env node

const {Command} = require('commander');
const fs = require('fs');
const fse = require('fs-extra');
const path = require('path');
const os = require('os');
const {execSync} = require('child_process');
require('colors');

const setupEnv = require('./setup');

const program = new Command();

const CONFIG_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'jvm-tool');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const SYMLINK_PATH = 'C:\\ProgramData\\JVM_Tool\\Current';

try {
    fs.mkdirSync(CONFIG_DIR, {recursive: true});
} catch (e) {
}

// Hàm kiểm tra quyền Admin
function checkAdmin() {
    try {
        execSync('net session', {stdio: 'ignore'});
        return true;
    } catch (e) {
        return false;
    }
}

// FIX: Hàm runAsAdmin xử lý đúng dấu cách trong đường dẫn
function runAsAdmin() {
    console.log('Requesting Administrator privileges...'.yellow);

    const exePath = process.execPath;
    const args = process.argv.slice(2);

    // 1. Bọc đường dẫn exe trong dấu nháy đơn (') để PowerShell hiểu đúng đường dẫn có dấu cách
    const safeExePath = `'${exePath}'`;

    // 2. Format tham số thành dạng danh sách: 'arg1', 'arg2'
    // Điều này giúp PowerShell truyền tham số chính xác vào file exe
    const safeArgs = args.map(a => `'${a}'`).join(", ");

    // 3. Xây dựng lệnh (Nếu không có tham số thì bỏ qua ArgumentList)
    const argPart = safeArgs ? `-ArgumentList ${safeArgs}` : '';
    const psCommand = `Start-Process -FilePath ${safeExePath} ${argPart} -Verb RunAs -Wait`;

    try {
        // Chạy lệnh PowerShell
        execSync(`powershell -Command "${psCommand}"`, {stdio: 'inherit'});
        process.exit(0);
    } catch (e) {
        console.log('Action cancelled by user or failed to elevate.'.red);
        process.exit(1);
    }
}

function getConfig() {
    if (fs.existsSync(CONFIG_FILE)) {
        return fse.readJsonSync(CONFIG_FILE);
    }
    return {storagePath: ''};
}

function saveConfig(data) {
    fse.writeJsonSync(CONFIG_FILE, data);
}

// --- CLI ---

program
    .name('jvm')
    .usage('<command> [options]')
    .description('Java Version Manager CLI')
    .version('1.0.0', '-v, --version', 'Output the current version')
    .helpOption('-h, --help', 'Display help for command');

// CMD: SETUP
program
    .command('setup')
    .description('Initialize system environment variables')
    .action(() => {
        if (!checkAdmin()) {
            runAsAdmin();
            return;
        }
        setupEnv();

        // Thêm log nhắc nhở quan trọng
        console.log('\nIMPORTANT: You must RESTART your terminal (or computer) for the new PATH to take effect.'.yellow.bold);

        console.log('\nPress any key to exit...');
        try {
            execSync('pause >nul');
        } catch (e) {
        }
    });

// CMD: CONFIG
program
    .command('config <path>')
    .description('Set the directory containing JDK versions')
    .action((inputPath) => {
        const absPath = path.resolve(inputPath);
        if (!fs.existsSync(absPath)) {
            console.log(`Directory "${absPath}" does not exist.`.red);
            return;
        }
        saveConfig({storagePath: absPath});
        console.log(`Java storage path saved: ${absPath}`.green);
    });

// CMD: LIST
program
    .command('list')
    .description('List all available Java versions')
    .action(() => {
        const {storagePath} = getConfig();
        if (!storagePath || !fs.existsSync(storagePath)) {
            console.log('Java storage path is not configured.'.red);
            console.log('Please run: jvm config <path_to_java_folder>'.yellow);
            return;
        }

        console.log(`Source: ${storagePath}`.cyan);

        let currentTarget = '';
        try {
            currentTarget = fs.realpathSync(SYMLINK_PATH);
        } catch (e) {
        }

        const files = fs.readdirSync(storagePath);
        const jdkFolders = files.filter(f => f.toLowerCase().startsWith('jdk') && fs.statSync(path.join(storagePath, f)).isDirectory());

        if (jdkFolders.length === 0) {
            console.log('No folders starting with "jdk" found inside source.'.yellow);
            return;
        }

        jdkFolders.forEach(folder => {
            const fullPath = path.join(storagePath, folder);
            const isCurrent = (fullPath === currentTarget);
            const prefix = isCurrent ? '* ' : '  ';
            const colorFn = isCurrent ? (s) => s.green.bold : (s) => s.white;
            console.log(prefix + colorFn(folder));
        });
    });

// CMD: USE
program
    .command('use <version>')
    .description('Switch to a specific Java version')
    .action((version) => {
        if (!checkAdmin()) {
            runAsAdmin();
            return;
        }

        const {storagePath} = getConfig();
        if (!storagePath) {
            console.log('Please run configuration first.'.red);
            try {
                execSync('pause >nul');
            } catch (e) {
            }
            return;
        }

        const files = fs.readdirSync(storagePath);
        const targetFolder = files.find(f => f.includes(version) && f.toLowerCase().startsWith('jdk'));

        if (!targetFolder) {
            console.log(`No version matching "${version}" found.`.red);
            try {
                execSync('pause >nul');
            } catch (e) {
            }
            return;
        }

        const targetPath = path.join(storagePath, targetFolder);

        try {
            if (fs.existsSync(SYMLINK_PATH)) {
                fse.removeSync(SYMLINK_PATH);
            }
            fs.symlinkSync(targetPath, SYMLINK_PATH, 'junction');

            console.log(`Switched to: ${targetFolder}`.green);
            console.log(`JAVA_HOME -> ${targetPath}`);

            console.log('\nSuccess! Press any key to close this window...');
            execSync('pause >nul');

        } catch (e) {
            console.log(`System Error: ${e.message}`.red);
            execSync('pause >nul');
        }
    });

program.showHelpAfterError('(add --help for additional information)');

program.parse(process.argv);