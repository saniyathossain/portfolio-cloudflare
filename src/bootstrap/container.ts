import { JsonContentRepository } from "../repositories/ContentRepository";
import { BrandResolver } from "../services/BrandResolver";
import { IconService } from "../services/IconService";
import { PortfolioService } from "../services/PortfolioService";

/** Composition root (≈ Laravel's service container): the single place services are wired to JSON content. */
const contentRepository = new JsonContentRepository();
export const uiConfig = contentRepository.uiConfig();

// Build-time variables: real environment first (Cloudflare Workers Builds), then Astro's .env handling for local builds.
const buildEnvironment = { ...import.meta.env, ...process.env };

export const portfolioService = new PortfolioService(contentRepository, () => new Date(), buildEnvironment);
export const portfolio = portfolioService.build();
export const iconService = new IconService(contentRepository.icons(), uiConfig.fallbackIconName);
export const brandResolver = new BrandResolver(contentRepository.brands(), uiConfig);
export const errorCatalog = contentRepository.errors();
