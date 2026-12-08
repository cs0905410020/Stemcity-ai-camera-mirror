from app.schemas.clothing import ConfiguredGarment, GarmentConfiguration
from app.services.virtual_tryon.catalogue import GarmentConfigurationService


class VirtualTryOnService:
    """Configuration boundary for future renderers. Current pixels stay in-browser."""
    def __init__(self, configurations: GarmentConfigurationService):
        self.configurations = configurations

    def configure(self, configuration: GarmentConfiguration) -> ConfiguredGarment:
        return self.configurations.configure(configuration)
