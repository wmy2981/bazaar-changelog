/**
 * 构建配置。
 *
 * 宿主用 CommonJS 加载插件，集市要的是「包根目录扁平」的 zip，两件事都由这里产出：
 * - 开发（`--mode development`）：产物落在仓库根目录（index.js / index.css / i18n/），不入库；
 * - 生产（`--mode production`）：先清空 dist，再放入 index.js、index.css、i18n/ 及静态文件，
 *   最后打成不带 dist/ 前缀的 package.zip。
 */
import {zipSync} from "fflate";
import fs from "node:fs";
import path from "node:path";
import {
    defineConfig,
    type Plugin,
} from "vite";

const root = import.meta.dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8")) as Record<string, unknown>;

/**
 * 图标与预览图放 assets/，打包后落在包根；还没生成时先跳过，由 pnpm run icon / preview 产图。
 */
function packageImages(): {source: string; name: string}[] {
    return (["icon", "preview"] as const)
        .map((field) => manifest[field])
        .filter((name): name is string => typeof name === "string" && name.length > 0)
        .map((name) => ({source: path.join(root, "assets", name), name}))
        .filter((entry) => fs.existsSync(entry.source));
}

/** 生产包里除产物与 i18n 以外的静态文件。 */
function packageFiles(): {source: string; name: string}[] {
    return [
        ...packageImages(),
        ...["plugin.json", "README.md", "README.zh-CN.md", "LICENSE"].map((name) => ({
            source: path.join(root, name),
            name,
        })),
    ];
}

/** 把 LICENSE 包装成块注释，在 generateBundle 阶段贴到 index.js 最前面（避免被压缩阶段删掉）。 */
function licenseBanner(): string {
    const lines = fs.readFileSync(path.join(root, "LICENSE"), "utf8").trimEnd().split(/\r?\n/);
    return [
        "/*!",
        ...lines.map((line) => (line ? ` * ${line}` : " *")),
        " */",
    ].join("\n");
}

/** 把产物目录里的全部文件按相对路径塞进一个扁平 zip（集市按根目录取文件）。 */
function writePackageZip(source: string, target: string): void {
    const files: Record<string, Uint8Array> = {};
    const collect = (directory: string): void => {
        for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
            const full = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                collect(full);
                continue;
            }
            files[path.relative(source, full).split(path.sep).join("/")] = fs.readFileSync(full);
        }
    };
    collect(source);
    fs.writeFileSync(target, zipSync(files, {level: 9}));
}

/**
 * 产物收尾：i18n 由宿主在运行时按语言读取，必须与 index.js 一起就位；
 * 生产模式再给 index.js 补许可头、复制静态文件并打 package.zip。
 */
function buildArtifacts(options: {production: boolean; outDir: string; banner: string}): Plugin {
    const outDir = path.join(root, options.outDir);
    return {
        name: "bazaar-changelog:artifacts",
        apply: "build",
        generateBundle(_options, bundle) {
            if (!options.production) {
                return;
            }
            for (const chunk of Object.values(bundle)) {
                if (chunk.type === "chunk" && chunk.fileName === "index.js") {
                    chunk.code = `${options.banner}\n${chunk.code}`;
                }
            }
        },
        writeBundle() {
            fs.cpSync(path.join(root, "src/i18n"), path.join(outDir, "i18n"), {recursive: true});
            if (!options.production) {
                return;
            }
            for (const file of packageFiles()) {
                fs.copyFileSync(file.source, path.join(outDir, file.name));
            }
            writePackageZip(outDir, path.join(root, "package.zip"));
        },
    };
}

export default defineConfig(({mode}) => {
    const production = mode === "production";
    const outDir = production ? "dist" : ".";
    const banner = production ? licenseBanner() : "";
    return {
        publicDir: false,
        build: {
            outDir,
            emptyOutDir: production,
            copyPublicDir: false,
            target: "es2021",
            sourcemap: production ? false : "inline",
            minify: production,
            lib: {
                entry: path.join(root, "src/index.ts"),
                // 思源用 CommonJS 加载插件包，集市也只认包根目录下的 index.js / index.css
                formats: ["cjs"],
                fileName: () => "index.js",
                cssFileName: "index",
            },
            rolldownOptions: {
                // siyuan 由宿主注入，绝不打包
                external: ["siyuan"],
                output: {
                    // src/index.ts 同时导出 default 与测试用常量，显式声明 named 消除混合导出警告
                    exports: "named",
                },
            },
        },
        plugins: [buildArtifacts({production, outDir, banner})],
    };
});
