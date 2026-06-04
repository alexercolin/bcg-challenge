interface PostHogConfig {
  apiKey: string;
  capturePageViews: boolean;
}
interface DatadogConfig {
  clientToken: string;
  env: 'production' | 'staging';
}
interface ZendeskConfig {
  subdomain: string;
  token: string;
}

interface ProviderRegistry {
  posthog: PostHogConfig;
  datadog: DatadogConfig;
  zendesk: ZendeskConfig;
}

interface ExtractionStrategy<TProvider extends keyof ProviderRegistry> {
  provider: TProvider;
  extract: (config: ProviderRegistry[TProvider]) => string[];
}

type StrategyPayloads = {
  [K in keyof ProviderRegistry as `${K}_Payload`]: ProviderRegistry[K];
};

class StrategyResolver {
  private strategies = new Map<string, ExtractionStrategy<any>>();

  registerStrategy<K extends keyof ProviderRegistry>(strategy: ExtractionStrategy<K>): void {
    this.strategies.set(strategy.provider, strategy);
  }

  resolveAndExecute<P extends keyof StrategyPayloads>(
    payloadType: P,
    config: StrategyPayloads[P]
  ): string[] {
    const providerName = payloadType.replace(/_Payload$/, "");

    const strategy = this.strategies.get(providerName);
    if (!strategy) {
      throw new Error(`Strategy for ${providerName} not found.`);
    }

    return strategy.extract(config);
  }
}

// Compilation verification
const resolver = new StrategyResolver();

// 1. Mock Strategies
const postHogStrat: ExtractionStrategy<'posthog'> = {
  provider: 'posthog',
  extract: (config) => [`Captured with key: ${config.apiKey}`]
};
resolver.registerStrategy(postHogStrat);

// 2. SHOULD COMPILE PERFECTLY:
const result = resolver.resolveAndExecute("posthog_Payload", {
  apiKey: "ph_12345",
  capturePageViews: true
});
console.log(result);

// 3. SHOULD FAIL TO COMPILE (Invalid payload key):
// @ts-expect-error
resolver.resolveAndExecute("invalid_Payload", { apiKey: "123" });

// 4. SHOULD FAIL TO COMPILE (Valid key, but wrong config structure for datadog):
// @ts-expect-error
resolver.resolveAndExecute("datadog_Payload", { apiKey: "ph_12345", capturePageViews: true });
