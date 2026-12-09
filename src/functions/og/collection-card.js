import { composeCard, fitDescription, fitHeading, stackLayers } from "./shared.js";

const DESCRIPTION_GAP = 26;

export default async function collectionCard({ title, description, brand = true }) {
	const [resolvedTitle, resolvedDescription] = await Promise.all([title, description]);

	const [titleImage, descriptionImage] = await Promise.all([
		fitHeading(resolvedTitle, { sizes: [100, 92, 84, 76, 68, 60, 52], width: 900, maxHeight: 220 }),
		resolvedDescription ? fitDescription(resolvedDescription, { sizes: [28, 26, 24], width: 900, maxHeight: 64 }) : undefined,
	]);

	const content = stackLayers([{ layer: titleImage }, ...(descriptionImage ? [{ layer: descriptionImage, gap: DESCRIPTION_GAP }] : [])]);

	return composeCard({ content, brand });
}
