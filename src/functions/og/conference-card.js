import { composeCard, fitDescription, fitHeading, stackLayers, tagsLayer } from "./shared.js";

const DESCRIPTION_GAP = 24;
const TAG_GAP = 18;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REGIONS = new Intl.DisplayNames(["en"], { type: "region" });

function formatDate(value) {
	const date = new Date(value);
	return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function formatDateRange(start, end) {
	const startDate = new Date(start);
	const endDate = end ? new Date(end) : undefined;

	if (!endDate || startDate.getTime() === endDate.getTime()) return formatDate(start);
	if (startDate.getUTCFullYear() !== endDate.getUTCFullYear()) {
		return `${formatDate(start)} – ${formatDate(end)}`;
	}
	if (startDate.getUTCMonth() !== endDate.getUTCMonth()) {
		return `${startDate.getUTCDate()} ${MONTHS[startDate.getUTCMonth()]} – ${formatDate(end)}`;
	}
	return `${startDate.getUTCDate()}–${endDate.getUTCDate()} ${MONTHS[endDate.getUTCMonth()]} ${endDate.getUTCFullYear()}`;
}

function eventLocation(event) {
	const location = event.location;
	const parts = [];

	if (location) {
		const country = location.country ? (REGIONS.of(location.country) ?? location.country) : undefined;
		parts.push([location.city, country].filter(Boolean).join(", "));
	}

	if (event.format === "virtual") parts.unshift("Virtual");
	else if (event.format === "hybrid") parts.push("Hybrid");

	return parts.filter(Boolean).join(" • ");
}

function chooseEvent(events) {
	if (!events.length) return undefined;

	const now = Date.now();
	const ongoing = events.find((event) => Date.parse(event.dates.start) <= now && Date.parse(event.dates.end ?? event.dates.start) >= now);
	if (ongoing) return { event: ongoing, upcoming: true };

	const upcoming = events.find((event) => Date.parse(event.dates.start) > now);
	if (upcoming) return { event: upcoming, upcoming: true };

	return { event: events[events.length - 1], upcoming: false };
}

function eventsFor(events) {
	return Object.values(events ?? {})
		.map((event) => ({ ...event }))
		.sort((a, b) => Date.parse(a.dates.start) - Date.parse(b.dates.start));
}

async function metaLayer(selected) {
	if (!selected) return undefined;

	const { event, upcoming } = selected;
	const location = eventLocation(event);
	const date = upcoming ? formatDateRange(event.dates.start, event.dates.end) : "";
	const text = [location, date].filter(Boolean).join(" • ");
	if (!text) return undefined;

	return fitDescription(text, { width: 1000 });
}

export default async function conferenceCard(conference) {
	const [title, tagsValue, eventsValue] = await Promise.all([conference.title, conference.tags, conference.events]);
	const tags = Array.isArray(tagsValue) ? tagsValue.map(String) : [];
	const selected = chooseEvent(eventsFor(eventsValue));

	const [tagsImage, titleImage, description] = await Promise.all([tagsLayer(tags), fitHeading(title), metaLayer(selected)]);

	const content = stackLayers([
		...(tagsImage ? [{ layer: tagsImage }] : []),
		{ layer: titleImage, gap: tagsImage ? TAG_GAP : 0 },
		...(description ? [{ layer: description, gap: DESCRIPTION_GAP }] : []),
	]);

	return composeCard({ content });
}
