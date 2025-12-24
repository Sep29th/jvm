const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');
require('colors');

const APP_DATA_DIR = 'C:\\ProgramData\\JVM_Tool';
const SYMLINK_DIR = path.join(APP_DATA_DIR, 'Current');

function checkAdmin() {
    try {
        execSync('net session', {stdio: 'ignore'});
        return true;
    } catch (e) {
        return false;
    }
}

module.exports = function setup() {
    console.log('Initializing environment for JVM Tool...'.cyan);

    // 1. Tạo thư mục hệ thống
    try {
        fs.mkdirSync(APP_DATA_DIR, {recursive: true});

        if (!fs.existsSync(SYMLINK_DIR)) {
            const tempDir = path.join(APP_DATA_DIR, 'temp_home');
            fs.mkdirSync(tempDir, {recursive: true});
            fs.symlinkSync(tempDir, SYMLINK_DIR, 'junction');
        }
        console.log(`System directory checked: ${APP_DATA_DIR}`.green);
    } catch (e) {
        console.log(`Failed to create system directory. Access denied: ${e.message}`.red);
    }

    // 2. Setup Environment (Cần quyền Admin)
    if (checkAdmin()) {
        try {
            console.log('Configuring JAVA_HOME...'.cyan);
            execSync(`setx /M JAVA_HOME "${SYMLINK_DIR}"`);
            console.log(`JAVA_HOME set to ${SYMLINK_DIR}`.green);

        } catch (e) {
            console.log('Failed to configure environment variables.'.red);
        }
    } else {
        console.log('Warning: JAVA_HOME and Path could not be set due to lack of Administrator privileges.'.yellow);
    }
};