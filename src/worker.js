export default {
	async fetch(request, env) {
		return env.ASSETS.fetch(request);
	},

	async scheduled(controller, env, ctx) {
		if (!env.DEPLOY_HOOK_URL) {
			console.error("DEPLOY_HOOK_URL is not set; skipping nightly rebuild.");
			return;
		}

		try {
			const response = await fetch(env.DEPLOY_HOOK_URL, { method: "POST" });

			if (!response.ok) {
				console.error(`Nightly rebuild trigger failed: ${response.status} ${await response.text()}`);
				return;
			}

			const result = await response.json().catch(() => null);
			const buildId = result?.result?.build_uuid;
			console.log(`Nightly rebuild triggered${buildId ? `: ${buildId}` : ""}.`);
		} catch (error) {
			console.error(`Nightly rebuild trigger failed: ${error}`);
		}
	},
};
