import "@materialssystems/cad-core/fonts";
import "@materialssystems/cad-core/styles.css";
import "@materialssystems/cad-materials/styles.css";
import { mountCadApp } from "@materialssystems/cad-core";
import { registerMaterials } from "@materialssystems/cad-materials";

registerMaterials();
mountCadApp();
