import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { fetchObservado } from "./telemetria";

export const authCliente = createAuthClient({
	plugins: [emailOTPClient()],
	fetchOptions: { customFetchImpl: fetchObservado },
});
