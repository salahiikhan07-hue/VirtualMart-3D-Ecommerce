import {preview} from "vite";
const origin=process.env.VM_TEST_ORIGIN;
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw new Error("Use verify-api.ps1 -AdminPreview");
await preview({configFile:false,preview:{host:"127.0.0.1",port:Number(process.env.VM_PREVIEW_PORT),strictPort:true,proxy:{"/api":origin}}});
