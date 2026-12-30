import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import appCss from "../styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
	{
		head: () => ({
			meta: [
				{ charSet: "utf-8" },
				{ name: "viewport", content: "width=device-width, initial-scale=1" },
				{ name: "theme-color", content: "#24463f" },
				{ title: "Meu Canto" },
				{
					name: "description",
					content:
						"Fotografe um cômodo, conte o que imagina e veja como ele pode ficar.",
				},
			],
			links: [
				{ rel: "stylesheet", href: appCss },
				{ rel: "icon", type: "image/svg+xml", href: "/icone.svg" },
				{ rel: "apple-touch-icon", href: "/icones/icone-apple.png" },
				{ rel: "manifest", href: "/manifest.webmanifest" },
			],
		}),
		shellComponent: Documento,
	},
);

function Documento({ children }: { children: ReactNode }) {
	return (
		<html lang="pt-BR">
			<head>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}
