/**
 * Wettersymbole mit ihren Namen. Nur hier steht, welches Symbol zu welchem
 * Wetterzustand gehört.
 */
import SvgIcon from "@mui/material/SvgIcon";

import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import CloudOutlinedIcon from "@mui/icons-material/CloudOutlined";
import CloudIcon from "@mui/icons-material/Cloud";
import FoggyIcon from "@mui/icons-material/Foggy";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import ThunderstormOutlinedIcon from "@mui/icons-material/ThunderstormOutlined";
import ThermostatIcon from "@mui/icons-material/Thermostat";

import * as TEXT from "../../../constants/text";

import {WeatherCondition} from "../../Home/openMeteo";

/** Symbol pro Wetterzustand. MUI kennt keine Regenwolke, darum steht der Tropfen für Regen. */
const WEATHER_ICONS: Record<WeatherCondition, typeof SvgIcon> = {
  sunny: WbSunnyOutlinedIcon,
  partlyCloudy: CloudOutlinedIcon,
  cloudy: CloudIcon,
  fog: FoggyIcon,
  rain: WaterDropOutlinedIcon,
  snow: AcUnitIcon,
  thunderstorm: ThunderstormOutlinedIcon,
  unknown: ThermostatIcon,
};

/**
 * Props des Wettersymbols.
 *
 * @param condition - Wetterzustand, der gezeigt wird.
 */
type WeatherIconProps = {
  condition: WeatherCondition;
};

/**
 * Symbol eines Wetterzustands in der Farbe des umgebenden Textes. Der Name des
 * Zustands steht für Screenreader und als Tooltip bereit.
 *
 * @example
 * <WeatherIcon condition="rain" />
 */
export const WeatherIcon = ({condition}: WeatherIconProps) => {
  const Icon = WEATHER_ICONS[condition];

  return (
    <Icon fontSize="small" titleAccess={TEXT.WEATHER_CONDITIONS[condition]} />
  );
};
