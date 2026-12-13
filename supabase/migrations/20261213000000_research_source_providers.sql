-- Expand private research provenance without rewriting past runs or changing grants.
-- Apply before deploying the worker and exposing the new selections in research-api.
alter table research.sources
  drop constraint sources_provider_check,
  add constraint sources_provider_check check (
    provider in ('arxiv','openalex','crossref','pubmed','europepmc','datacite','zenodo','dryad')
  );

alter table research.retrievals
  drop constraint retrievals_provider_check,
  drop constraint retrievals_requested_provider_check,
  add constraint retrievals_provider_check check (
    provider in ('arxiv','openalex','crossref','pubmed','europepmc','datacite','zenodo','dryad')
  ),
  add constraint retrievals_requested_provider_check check (
    requested_provider in ('arxiv','openalex','crossref','pubmed','europepmc','datacite','zenodo','dryad')
  );
