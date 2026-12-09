import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { COLOURS } from "./palette.js";

export { COLOURS } from "./palette.js";

export const WIDTH = 1200;
export const HEIGHT = 630;
export const MARGIN = 85;
export const CONTENT_WIDTH = WIDTH - MARGIN * 2;
export const BRAND_TOP = 548;
export const TITLE_SIZES = [100, 92, 84, 76, 68, 60, 52];
export const TITLE_MAX_HEIGHT = 220;

export const HEADING_FAMILY = "Texturina";
export const BODY_FAMILY = "sans-serif";

// Static WOFF2 instance bundled with the renderer so Pango loads it proper in CD.
const FONT = fileURLToPath(new URL("./Texturina-Bold.woff2", import.meta.url));
const BASE_WEIGHT = 400;
const FRAME_INSET = 12;
const DIVIDER_WIDTH = 140;
const DIVIDER_HEIGHT = 2;
const DIVIDER_GAP = 24;

let backgroundCache;
const staticTextCache = new Map();

export function contentTop(height) {
	return Math.round(120 + Math.max(0, (400 - height) / 2));
}

function background() {
	backgroundCache ??= renderBackground();
	return backgroundCache;
}

async function renderBackground() {
	const svg = `
		<svg width="${WIDTH}" height="${HEIGHT}">
			<rect width="${WIDTH}" height="${HEIGHT}" fill="${COLOURS.rule}"/>
			<rect x="${FRAME_INSET}" y="${FRAME_INSET}" width="${WIDTH - FRAME_INSET * 2}" height="${HEIGHT - FRAME_INSET * 2}" fill="${COLOURS.background}"/>
		</svg>
	`;
	return sharp(Buffer.from(svg)).png().toBuffer();
}

function rule(width, height, colour, opacity = 1) {
	return Buffer.from(`<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${colour}" fill-opacity="${opacity}"/></svg>`);
}

export function escapePango(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export async function renderText(markup, font, width, options = {}) {
	const { align = "left", lineHeight } = options;
	const hasWeight = /\b(?:Bold|Semi-?Bold|Medium|Light|Book|Black|Heavy|Thin|[1-9]00)\b/i.test(font);
	const lineHeightAttribute = lineHeight ? ` line_height="${lineHeight}"` : "";
	const body = hasWeight ? markup : `<span weight="${BASE_WEIGHT}">${markup}</span>`;
	const text = `<span${lineHeightAttribute}>${body}</span>`;
	const { data, info } = await sharp({
		text: {
			text,
			font,
			fontfile: FONT,
			rgba: true,
			width,
			align,
			wrap: "word",
		},
	})
		.png()
		.toBuffer({ resolveWithObject: true });
	return { image: data, width: info.width, height: info.height };
}

export async function fitText(text, options) {
	const { colour, family = HEADING_FAMILY, weight = "Bold", sizes, width = CONTENT_WIDTH, maxHeight = TITLE_MAX_HEIGHT, align = "center", lineHeight } = options;

	let last;
	for (const size of sizes) {
		const font = `${family} ${weight ? `${weight} ` : ""}${size}`;
		const rendered = await renderText(`<span foreground="${colour}">${escapePango(text)}</span>`, font, width, { align, lineHeight });
		last = { ...rendered, size };
		if (rendered.height <= maxHeight) break;
	}
	return last;
}

export function fitHeading(text, options = {}) {
	const { sizes = TITLE_SIZES, width = CONTENT_WIDTH, maxHeight = TITLE_MAX_HEIGHT } = options;
	return fitText(text, { colour: COLOURS.text, sizes, width, maxHeight, lineHeight: 0.7 });
}

export function fitDescription(text, options = {}) {
	const { sizes = [30, 27, 24], width = CONTENT_WIDTH, maxHeight = 70 } = options;
	return fitText(text, { colour: COLOURS.muted, family: BODY_FAMILY, weight: "", sizes, width, maxHeight });
}

function cachedText(key, factory) {
	if (!staticTextCache.has(key)) {
		staticTextCache.set(key, factory());
	}
	return staticTextCache.get(key);
}

export function tagsLayer(tags) {
	const values = tags.map(String).filter(Boolean);
	if (!values.length) return undefined;

	const key = `tags|${values.join("|")}`;
	return cachedText(key, () => {
		const separator = `<span foreground="${COLOURS.accent}">\u2002·\u2002</span>`;
		const markup = values.map((tag) => `<span foreground="${COLOURS.accent}">${escapePango(tag.toUpperCase())}</span>`).join(separator);
		return renderText(`<span line_height="1.0">${markup}</span>`, `${HEADING_FAMILY} Bold 24`, CONTENT_WIDTH, { align: "center" });
	});
}

const BRAND_MARKUP = `<span foreground="${COLOURS.text}" font_desc="${HEADING_FAMILY} Bold 34">TechConf</span><span foreground="${COLOURS.accent}" font_desc="${HEADING_FAMILY} Bold 34">.</span><span foreground="${COLOURS.text}" font_desc="${HEADING_FAMILY} Bold 34">Directory</span>`;

export function brandLayer() {
	return cachedText("brand", () => renderText(BRAND_MARKUP, `${HEADING_FAMILY} Bold 34`, 600));
}

export function stackLayers(items) {
	const height = items.reduce((total, { layer, gap = 0 }) => total + gap + layer.height, 0);
	let top = contentTop(height);

	return items.map(({ layer, gap = 0 }) => {
		top += gap;
		const spec = { input: layer.image, top, left: Math.round((WIDTH - layer.width) / 2) };
		top += layer.height;
		return spec;
	});
}

export async function composeCard({ content = [], brand: showBrand = true, background: imageBackground, format = "webp" }) {
	const layers = [...content];

	if (showBrand) {
		const brand = await brandLayer();
		layers.push(
			{
				input: rule(DIVIDER_WIDTH, DIVIDER_HEIGHT, COLOURS.accent),
				top: BRAND_TOP - DIVIDER_GAP,
				left: Math.round((WIDTH - DIVIDER_WIDTH) / 2),
			},
			{ input: brand.image, top: BRAND_TOP, left: Math.round((WIDTH - brand.width) / 2) },
		);
	}

	return compose(layers, { background: imageBackground, format });
}

export async function compose(layers, { background: imageBackground, format = "webp" } = {}) {
	for (const [index, layer] of layers.entries()) {
		if (!layer?.input) {
			throw new TypeError(`Open Graph layer ${index} has no input.`);
		}
	}
	const image = sharp(imageBackground ?? (await background())).composite(layers);
	const output =
		format === "png" ? await image.png({ palette: true, quality: 100, effort: 7, compressionLevel: 9 }).toBuffer() : await image.webp({ quality: 80, effort: 6, smartSubsample: true }).toBuffer();
	return new Uint8Array(output);
}
