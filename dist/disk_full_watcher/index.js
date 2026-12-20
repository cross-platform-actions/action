require('./sourcemap-register.js');/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ 962:
/***/ (function(__unused_webpack_module, exports, __nccwpck_require__) {


var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
const connection_1 = __nccwpck_require__(580);
const runner_disk_full_record_1 = __nccwpck_require__(444);
const vm_disk_image_1 = __nccwpck_require__(89);
const watcher_1 = __nccwpck_require__(218);
function main() {
    return __awaiter(this, void 0, void 0, function* () {
        const [socketPath, recordPath, diskImagePath] = process.argv.slice(2);
        new watcher_1.DiskFullWatcher({
            monitor: yield connection_1.QmpConnection.accept(socketPath),
            record: new runner_disk_full_record_1.RunnerDiskFullRecord(recordPath),
            diskImage: new vm_disk_image_1.VmDiskImage(diskImagePath)
        }).watch();
    });
}
main();
//# sourceMappingURL=main.js.map

/***/ }),

/***/ 444:
/***/ (function(__unused_webpack_module, exports, __nccwpck_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.RunnerDiskFullRecord = void 0;
const fs = __importStar(__nccwpck_require__(147));
class RunnerDiskFullRecord {
    constructor(path = RunnerDiskFullRecord.defaultPath) {
        this.path = path;
    }
    get isPresent() {
        return fs.existsSync(this.path);
    }
    save() {
        fs.writeFileSync(this.path, '');
    }
    clear() {
        fs.rmSync(this.path, { force: true });
    }
    errorToReport(failure) {
        return this.isPresent ? Error(RunnerDiskFullRecord.message) : failure;
    }
}
exports.RunnerDiskFullRecord = RunnerDiskFullRecord;
RunnerDiskFullRecord.defaultPath = '/tmp/cross-platform-actions-disk-full';
RunnerDiskFullRecord.message = "The runner ran out of disk space for the VM's disk image, so the VM was " +
    'stopped and its disk image deleted. The disk image grows on the runner ' +
    'as the guest writes to its disk. Free up disk space on the runner ' +
    'before the VM starts, or use a runner with more disk space.';
//# sourceMappingURL=runner_disk_full_record.js.map

/***/ }),

/***/ 89:
/***/ (function(__unused_webpack_module, exports, __nccwpck_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.VmDiskImage = void 0;
const fs = __importStar(__nccwpck_require__(147));
class VmDiskImage {
    constructor(path) {
        this.path = path;
    }
    delete() {
        fs.rmSync(this.path, { force: true });
    }
}
exports.VmDiskImage = VmDiskImage;
//# sourceMappingURL=vm_disk_image.js.map

/***/ }),

/***/ 218:
/***/ ((__unused_webpack_module, exports) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.DiskFullWatcher = void 0;
class DiskFullWatcher {
    constructor({ monitor, record, diskImage }) {
        this.monitor = monitor;
        this.record = record;
        this.diskImage = diskImage;
    }
    watch() {
        this.monitor.onMessage(message => this.handle(message));
        this.monitor.execute('qmp_capabilities');
    }
    handle(message) {
        if (!message.stopsVmForLackOfSpace || this.record.isPresent)
            return;
        this.record.save();
        this.monitor.execute('quit');
        this.diskImage.delete();
    }
}
exports.DiskFullWatcher = DiskFullWatcher;
//# sourceMappingURL=watcher.js.map

/***/ }),

/***/ 580:
/***/ (function(__unused_webpack_module, exports, __nccwpck_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.QmpConnection = void 0;
const net = __importStar(__nccwpck_require__(808));
const readline = __importStar(__nccwpck_require__(521));
const message_1 = __nccwpck_require__(317);
class QmpConnection {
    constructor(stream) {
        this.stream = stream;
    }
    static accept(socketPath) {
        return __awaiter(this, void 0, void 0, function* () {
            return new Promise((resolve, reject) => {
                const server = net.createServer(socket => {
                    server.close();
                    resolve(new QmpConnection(socket));
                });
                server.once('error', reject);
                server.listen(socketPath);
            });
        });
    }
    onMessage(listener) {
        readline
            .createInterface({ input: this.stream })
            .on('line', line => listener(message_1.QmpMessage.parse(line)));
    }
    execute(command) {
        this.stream.write(`${JSON.stringify({ execute: command })}\n`);
    }
}
exports.QmpConnection = QmpConnection;
//# sourceMappingURL=connection.js.map

/***/ }),

/***/ 317:
/***/ ((__unused_webpack_module, exports) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.QmpMessage = void 0;
class QmpMessage {
    constructor(data) {
        this.data = data;
    }
    static parse(line) {
        return new QmpMessage(JSON.parse(line));
    }
    get stopsVmForLackOfSpace() {
        var _a;
        return (this.data.event === 'BLOCK_IO_ERROR' &&
            ((_a = this.data.data) === null || _a === void 0 ? void 0 : _a.nospace) === true &&
            this.data.data.action === 'stop');
    }
}
exports.QmpMessage = QmpMessage;
//# sourceMappingURL=message.js.map

/***/ }),

/***/ 147:
/***/ ((module) => {

module.exports = require("fs");

/***/ }),

/***/ 808:
/***/ ((module) => {

module.exports = require("net");

/***/ }),

/***/ 521:
/***/ ((module) => {

module.exports = require("readline");

/***/ })

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __nccwpck_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		var threw = true;
/******/ 		try {
/******/ 			__webpack_modules__[moduleId].call(module.exports, module, module.exports, __nccwpck_require__);
/******/ 			threw = false;
/******/ 		} finally {
/******/ 			if(threw) delete __webpack_module_cache__[moduleId];
/******/ 		}
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/compat */
/******/ 	
/******/ 	if (typeof __nccwpck_require__ !== 'undefined') __nccwpck_require__.ab = __dirname + "/";
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	var __webpack_exports__ = __nccwpck_require__(962);
/******/ 	module.exports = __webpack_exports__;
/******/ 	
/******/ })()
;
//# sourceMappingURL=index.js.map