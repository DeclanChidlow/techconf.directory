import { COLOURS, CONTENT_WIDTH, HEADING_FAMILY, composeCard, escapePango, fitDescription, fitHeading, renderText, stackLayers } from "./shared.js";

const DESCRIPTION_GAP = 24;
const WEBSITE_GAP = 16;
const REGIONS = new Intl.DisplayNames(["en"], { type: "region" });

function locationLabel(location) {
	if (!location) return "";
	const country = location.country ? (REGIONS.of(location.country) ?? location.country) : undefined;
	return [location.city, country].filter(Boolean).join(", ");
}

async function websiteLayer(website) {
	if (!website) return undefined;
	return renderText(`<span foreground="${COLOURS.accent}">${escapePango(website)}</span>`, `${HEADING_FAMILY} Bold 26`, CONTENT_WIDTH, { align: "center" });
}

export default async function speakerCard(speaker) {
	const [name, locationValue, website] = await Promise.all([speaker.name, speaker.location, speaker.website]);
	const location = locationLabel(locationValue);

	const [titleImage, description, websiteImage] = await Promise.all([fitHeading(name), location ? fitDescription(location, { width: 1000 }) : undefined, websiteLayer(website)]);

	const content = stackLayers([{ layer: titleImage }, ...(description ? [{ layer: description, gap: DESCRIPTION_GAP }] : []), ...(websiteImage ? [{ layer: websiteImage, gap: WEBSITE_GAP }] : [])]);

	return composeCard({ content });
}
