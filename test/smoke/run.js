'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { runTests } = require('@vscode/test-electron')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osb-'))
fs.writeFileSync(path.join(dir, 'main.c'), `#include <stdio.h>

int total(int n) {
    int sum = 0;
    int i;
    for (i = 1; i <= n; i++) {
        sum += i;
    }
    return sum;
}

int main(void) {
    int unused;
    printf("%d\\n", total(10));
    return 0;
}
`)
runTests({
  version: process.argv[2] || 'stable',
  extensionDevelopmentPath: path.join(__dirname, '..', '..'),
  extensionTestsPath: __dirname,
  extensionTestsEnv: { ORCA_SIDEBAR_HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'osb-home-')), SMOKE_SHOT: path.join(process.cwd(), 'screen.png') },
  launchArgs: [dir, '--disable-extensions', '--disable-workspace-trust']
}).catch((error) => {
  console.error(error)
  process.exit(1)
})
