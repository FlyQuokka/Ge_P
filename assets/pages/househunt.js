// ============================================================
//  设置
// ============================================================
const SLIP = "https://public-services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services";
// 西澳政府公开地图服务里用到的图层（服务名/MapServer/图层号）
const LY = {
  address:       "Places_and_Addresses/MapServer/4",   // 地址和地块 LGATE-002
  locality:      "Boundaries/MapServer/16",            // 区域边界 LGATE-234
  plan:          "Property_and_Planning/MapServer/135",// 规划图范围 LGATE-284（SP = strata plan）
  bushfire:      "Bush_Fire_Prone_Areas/MapServer/23", // 山火易发区 OBRM-026
  floodway:      "Water/MapServer/23",                 // 百年一遇行洪道和洪泛边缘 DWER-014
  floodplain:    "Water/MapServer/21",                 // 各种频率的洪泛区 DWER-020
  rcode:         "Property_and_Planning/MapServer/111",// R-Codes 住宅密度 DPLH-070
  zone:          "Property_and_Planning/MapServer/112",// 规划分区 DPLH-071
  region:        "Property_and_Planning/MapServer/48", // 区域规划（如珀斯 MRS）的分区和保留地 DPLH-023
  heritageList:  "People_and_Society/MapServer/16",    // 本地遗产名单 DPLH-090
  heritageArea:  "People_and_Society/MapServer/15",    // 遗产区 DPLH-089
  stateRegister: "People_and_Society/MapServer/7",     // 州遗产名录 DPLH-006
  contaminated:  "Environment/MapServer/5",            // 污染场地 DWER-059
  noise:         "Property_and_Planning/MapServer/100",// 交通噪音区 SPP 5.4 DPLH-057
  perthAirport:  "Property_and_Planning/MapServer/77", // 珀斯机场 SPP 5.1 DPLH-046
  jandakot:      "Property_and_Planning/MapServer/78", // Jandakot 机场 SPP 5.3 DPLH-047
  river:         "Property_and_Planning/MapServer/11", // 天鹅河和坎宁河开发管控区 DBCA-028
  acidSoil:      "Soil_Risk_Map/MapServer/3",          // 酸性硫酸盐土风险 DWER-055
};
const ADDR_FIELDS = "land_id,road_number_type,road_number_1,road_number_2,lot_number,road_name,road_type,road_suffix,locality";

// 新州政府的公开地图服务（完整网址）
const NSW_SPATIAL = "https://portal.spatial.nsw.gov.au/server/rest/services";
const NSW_PLAN = "https://mapprod3.environment.nsw.gov.au/arcgis/rest/services";
const LYN = {
  property:    NSW_SPATIAL + "/NSW_Land_Parcel_Property_Theme/FeatureServer/12",   // 地址和产权范围（Property）
  lot:         NSW_SPATIAL + "/NSW_Land_Parcel_Property_Theme/FeatureServer/8",    // 地块（Lot，planlabel 以 SP 开头 = strata plan）
  addressStr:  NSW_SPATIAL + "/NSW_Geocoded_Addressing_Theme/FeatureServer/3",     // 地址名单（按街道查）
  strataHub:   NSW_SPATIAL + "/StrataHub/FeatureServer/0",                          // strata plan 名单（单位数、登记日期）
  suburb:      NSW_SPATIAL + "/NSW_Administrative_Boundaries_Theme/FeatureServer/2",// 区（suburb）边界
  mine:        NSW_SPATIAL + "/NSW_Administrative_Boundaries_Theme/FeatureServer/7",// 矿区沉降区
  heritage:    NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer/0",     // 遗产（各市政府 LEP）
  zone:        NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer/2",     // 规划分区
  reservation: NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer/3",     // 规划保留地（将来可能征用）
  lotSize:     NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer/4",     // 最小地块面积
  height:      NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer/5",     // 限高
  shr:         NSW_PLAN + "/ePlanning/Planning_Portal_Principal_Planning/MapServer/221", // 州遗产名录范围
  bushfire:    NSW_PLAN + "/ePlanning/Planning_Portal_Hazard/MapServer/229",       // 山火易发区
  flood:       NSW_PLAN + "/ePlanning/Planning_Portal_Hazard/MapServer/230",       // 洪水规划图
  landslide:   NSW_PLAN + "/ePlanning/Planning_Portal_Hazard/MapServer/232",       // 滑坡风险
  acid:        NSW_PLAN + "/ePlanning/Planning_Portal_Protection/MapServer/234",   // 酸性硫酸盐土
};

// 维州政府的公开地图服务（Vicmap）。按地图上的点查很快；按编号查地块很慢（十几秒），所以地块都按点查
const VICMAP = "https://services-ap1.arcgis.com/P744lA0wf4LlBZ84/arcgis/rest/services";
const VIC_GEO = "https://opendata.maps.vic.gov.au/geoserver";   // 同一批数据的 WMS（地图图片）和 WFS（按位置查）
const LYV = {
  address:  VICMAP + "/Vicmap_Address/FeatureServer/0",           // 门牌地址（点）
  property: VICMAP + "/Vicmap_Property/FeatureServer/0",          // 产权范围（多边形）
  propAddr: VICMAP + "/Vicmap_Property_Address/FeatureServer/0",  // 产权范围 + 地址（地图上点的位置用）
  parcel:   VICMAP + "/Vicmap_Parcel/FeatureServer/0",            // 地块（lot 是 "CM…" 的是公共部分 = 有 owners corporation）
  overlay:  VICMAP + "/Vicmap_Planning/FeatureServer/2",          // 规划覆盖区（洪水、遗产、山火管理等）
  zone:     VICMAP + "/Vicmap_Planning/FeatureServer/3",          // 规划分区
  bpa:      VICMAP + "/Vicmap_Planning/FeatureServer/9",          // 山火易发区（BPA）
  locality: VICMAP + "/Vicmap_Admin/FeatureServer/11",            // 区（locality）边界
};
const VIC_ADDR_FIELDS = "property_pfi,blg_unit_prefix_1,blg_unit_id_1,blg_unit_suffix_1,house_prefix_1,house_number_1,house_suffix_1," +
  "house_number_2,house_suffix_2,road_name,road_type,road_suffix,locality_name,postcode";

// 昆州政府的公开地图服务（QSpatial）和布里斯班市政府的公开数据（City Plan 2014）
const QSPATIAL = "https://spatial-gis.information.qld.gov.au/arcgis/rest/services";
const QLPPF = QSPATIAL + "/PlanningCadastre/LandParcelPropertyFramework/MapServer";
const QADMIN = QSPATIAL + "/Boundaries/AdminBoundariesFramework/MapServer";
const LYQ = {
  address:   QLPPF + "/0",    // 门牌地址（点，带 lot/plan）
  parcel:    QLPPF + "/4",    // 地块（含 strata、easement）
  base:      QLPPF + "/8",    // 基础地块（community titles scheme 是整块 lot 0）
  locality:  QLPPF + "/19",   // 区（locality）边界
  qfao:      QADMIN + "/15",  // 洪泛区评估图（州，粗略）
  heritage:  QADMIN + "/78",  // 州遗产名录范围
  // 酸性硫酸盐土调查图：1:25,000、1:50,000、1:100,000，先用最细的
  acid: [1902, 1952, 2002].map(l => QSPATIAL + "/GeoscientificInformation/SoilsAndLandResource/MapServer/" + l),
  erosion:   QADMIN + "/61",  // 海岸侵蚀区（全部）
  stormHigh: QSPATIAL + "/PlanningCadastre/CoastalManagement/MapServer/11",  // 风暴潮淹没区：高风险
  stormMed:  QSPATIAL + "/PlanningCadastre/CoastalManagement/MapServer/12",  // 风暴潮淹没区：中风险
  seqLand:   QSPATIAL + "/PlanningCadastre/StatePlanning/MapServer/140",     // 东南昆州区域规划土地类别
  bpaTiles:  "https://tiles.arcgis.com/tiles/vkTwD8kHw2woKBqV/arcgis/rest/services/Bushfire_Prone_Areas/MapServer",  // 山火易发区（QFES，只有图片）
  buildings: QSPATIAL + "/Structure/BuildingsAndSettlements/MapServer/11",   // 房屋轮廓：激光扫描（LiDAR）自动生成，按项目区、不是全州；status='Current' 是最新的（Buildings - Queensland series，CC BY 4.0）
};
const QLD_ADDR_FIELDS = "lot,plan,lotplan,unit_number,unit_suffix,street_no_1,street_no_1_suffix,street_no_2,street_no_2_suffix," +
  "street_name,street_type,street_suffix,locality,latitude,longitude";
const BCC = "https://services2.arcgis.com/dEKgZETqwmDAh1rP/arcgis/rest/services";
const bcc = name => `${BCC}/${name}/FeatureServer/0`;
const LYB = {
  zoning:    bcc("Zoning_opendata"),
  riverFpa:  bcc("Flood_overlay_Brisbane_River_flood_planning_area"),
  creekFpa:  bcc("Flood_overlay_Creek_waterway_flood_planning_area"),
  overland:  bcc("Flood_overlay_Overland_flow"),
  floodRisk: bcc("Flood_Awareness_Flood_Risk_Overall"),
  flood1974: bcc("Flood_Awareness_Historic_Brisbane_River_Floods_Jan1974"),
  flood2011: bcc("Flood_Awareness_Historic_Brisbane_River_Floods_Jan2011"),
  flood2022: bcc("Flood_Awareness_Historic_Brisbane_River_and_Creek_Floods_Feb2022"),
  bushfire:  bcc("Bushfire_overlay"),
  heritage:  bcc("Heritage_overlay"),
  localHeritage: bcc("Local_heritage_place"),
  character: bcc("Traditional_building_character_overlay"),
  landslide: bcc("Landslide_overlay"),
  anef:      bcc("City_Plan_2014_Airport_environs_overlay_Australian_Noise_Exposure_Forecast_ANEF"),
};

// 南澳：Location SA 公开的地图服务（规划分区、洪水覆盖区）和地址库。其他覆盖区在 data/househunt/sa/overlays/（见 update_househunt_sa.rb）
const LOCSA = "https://location.sa.gov.au/server6/rest/services";
const SAGEO = "https://basemap.geohub.sa.gov.au/arcgis/rest/services";
const LYS = {
  base:     LOCSA + "/GrowthManagementPublic/CodeAmendments_BaseLayers_plansadb/MapServer",   // 1 区（suburb）、2 规划分区
  flood:    LOCSA + "/ePlanningPublic/ConsultFlooding/MapServer",   // 6 洪水、7 一般洪水风险、8 洪水需要评估（CURRENT）
  geocoder: SAGEO + "/Locators/ALVS2CompositeSearch/GeocodeServer", // 地址库（找地址、地图上点的位置）
  street:   SAGEO + "/BaseMaps/StreetMapCased_wmas/MapServer/tile/{z}/{y}/{x}",  // 南澳政府街道图（有地块边界和门牌号）
};

// 塔州：Land Tasmania 的 theLIST 公开地图服务（不需要账号）。地址、地块、strata、规划、洪水、学校都在网页上直接查
const LIST_TAS = "https://services.thelist.tas.gov.au/arcgis/rest/services";
const LYT = {
  parcel:   LIST_TAS + "/Public/CadastreAndAdministrative/MapServer/38",  // 地块（TENURE_TY 产权类型：Freehold Title、Vertical / Horizontal Strata、Body Corporate = strata 的公共部分）
  address:  LIST_TAS + "/Public/CadastreAndAdministrative/MapServer/43",  // 门牌地址（点；PID = 产权编号，和地块对应）
  locality: LIST_TAS + "/Public/CadastreAndAdministrative/MapServer/7",   // 区（locality）边界
  cadastre: LIST_TAS + "/Public/CadastreAndAdministrative/MapServer",     // 地图上的地块边界（图层 38）
  planning: LIST_TAS + "/Public/PlanningOnline/MapServer",                // 13 分区、14 规划覆盖区（code overlay）、15 特定地区规划等；Kingborough 还在用临时规划：4 分区、3 覆盖区
  heritage: LIST_TAS + "/HT/HT_Public/MapServer",                         // 0 塔州遗产名录（Tasmanian Heritage Register）
  fires:    LIST_TAS + "/Public/EmergencyManagementPublic/MapServer/14",  // 最近 10 个火季烧过的范围（FIRE_TYPE：Bushfire 山火 / Planned Burn 计划烧除）
  acid:     LIST_TAS + "/Public/GeologicalAndSoils/MapServer/20",         // 沿海酸性硫酸盐土（ASS_PROBAB：High / Low / Extremely Low）
  flood:    LIST_TAS + "/Public/SES_FloodMapping/MapServer",              // SES 全州洪水图（栅格，按点查）：2/3 = 50 年一遇的深度（河流 / 地表径流），12/13 = 百年一遇，22/23 = 两百年一遇；10/11 = 百年一遇的危险等级 H1–H6
  schools:  LIST_TAS + "/Public/Education/MapServer",                     // 5 公立学校、10 天主教学校、11 独立学校（只现查位置，不转存）
  ortho:    LIST_TAS + "/Basemaps/Orthophoto/MapServer/tile/{z}/{y}/{x}", // 航拍图（CC BY-NC-ND 3.0 AU：只能非商业使用、不能改图）
  buildings: LIST_TAS + "/Public/TopographyAndRelief/MapServer/35",     // 房屋轮廓 Building Footprints（城镇住宅都有；CC BY 3.0 AU）
};
const TAS_ADDR_FIELDS = "PID,UNIT_NUMB,ST_NO_FROM,NO1_SUFFIX,ST_NO_TO,NO2_SUFFIX,STREET,ST_TYPE,ST_SUFFIX,LOCALITY,POSTCODE,GEO_TYPE";
const TAS_STRATA = /^(Vertical Strata|Horizontal Strata|Body Corporate)$/;   // strata 的单位和公共部分

// 每个州的设置。加一个州：在这里加一项，再加它的检查（CHECKS 里 region 是这个州的）和地图图层（OVERLAYS 里）
// crimeBy：犯罪统计按警区（district）还是按区（suburb）；zones：有没有学区边界（catchments/）；finder：教育部查学区的网站
const REGIONS = {
  WA: { code: "WA", label: T("西澳 WA", "WA"), title: T("珀斯找房助手", "Perth home finder"), slug: "wa", avgName: T("珀斯平均", "Perth average"), revenue: "RevenueWA", crimeBy: "district", zones: false,
        center: [-31.98, 115.87], dir: "data/househunt/",
        files: { suburbs: "suburbs.json", schools: "schools_wa.json", crime: "crime_wa.json", police: "wa_police_districts.json", policeGeo: "wa_police_districts.geojson", prices: "prices.json" },
        suburbExample: T("例如 Como", "e.g. Como"), addrExample: T("地址，例如 12 Preston St, Como 或 5/12 Preston Street Como", "Address, e.g. 12 Preston St, Como or 5/12 Preston Street Como"), schoolExample: T("公立学校名，例如 Rossmoyne", "Government school name, e.g. Rossmoyne"),
        schoolHint: T("只留下「最近的公立学校就是它」的房子（按直线距离，西澳没有公开的学区地图）", "Only keep homes whose nearest government school is this one (straight-line distance; WA has no public intake area map)"),
        mapHint: T("洪水区：浅蓝 = 百年一遇或更常见的洪水范围，深蓝 = 行洪道（更少见的极端洪水没有画出）。地块边界、R-Code 和遗产要放大到街区才会显示，学校要放大一点才显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。", "Flood areas: light blue = 1-in-100-year or more frequent floods, dark blue = floodway (rarer extreme floods are not shown). Lot boundaries, R-Codes and heritage appear when you zoom in to street level; schools appear when you zoom in a little. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
  NSW: { code: "NSW", label: T("新州 NSW", "NSW"), title: T("新州找房助手", "NSW home finder"), slug: "nsw", avgName: T("新州平均", "NSW average"), revenue: "Revenue NSW", crimeBy: "suburb", zones: true,
        zoneWord: "local enrolment area", edu: T("新州教育部", "NSW Department of Education"), finder: { t: "School Finder", u: "https://schoolfinder.education.nsw.gov.au/" },
        crimeLink: { t: T("BOCSAR 犯罪统计（可以看每个区的地图和趋势）", "BOCSAR crime statistics (maps and trends for each suburb)"), u: "https://bocsar.nsw.gov.au/statistics-dashboards/crime-and-policing.html" },
        center: [-33.85, 151.05], dir: "data/househunt/nsw/",
        files: { suburbs: "suburbs.json", schools: "schools.json", crime: "crime.json", catchIndex: "catchments/index.json", prices: "prices.json" },
        suburbExample: T("例如 Epping", "e.g. Epping"), addrExample: T("地址，例如 10 Essex St, Epping 或 5/10 Essex Street Epping", "Address, e.g. 10 Essex St, Epping or 5/10 Essex Street Epping"), schoolExample: T("公立学校名，例如 Epping Boys", "Government school name, e.g. Epping Boys"),
        schoolHint: T("只留下在这所学校学区（local enrolment area）里的房子（按教育部公布的学区边界）", "Only keep homes in this school's local enrolment area (the department's published boundaries)"),
        mapHint: T("洪水区只包括把洪水规划图放进 LEP 的市政府，其他地方要看合同里的 10.7 规划证书。规划分区、地块边界和遗产要放大到街区才会显示，学校要放大一点才显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。", "Flood areas only cover councils that have put flood planning maps into their LEP; elsewhere, check the 10.7 planning certificate in the contract. Zoning, lot boundaries and heritage appear when you zoom in to street level; schools appear when you zoom in a little. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
  VIC: { code: "VIC", label: T("维州 VIC", "VIC"), title: T("维州找房助手", "Victoria home finder"), slug: "vic", avgName: T("维州平均", "Victorian average"), revenue: "SRO Victoria", crimeBy: "suburb", zones: true,
        zoneWord: "school zone", edu: T("维州教育部", "Victorian Department of Education"), finder: { t: "Find my School", u: "https://www.findmyschool.vic.gov.au/" },
        crimeLink: { t: T("维州犯罪统计局 CSA（可以按区查趋势）", "Crime Statistics Agency Victoria (trends by suburb)"), u: "https://www.crimestatistics.vic.gov.au/" },
        center: [-37.84, 145.0], dir: "data/househunt/vic/",
        files: { suburbs: "suburbs.json", schools: "schools.json", crime: "crime.json", catchIndex: "catchments/index.json", prices: "prices.json" },
        suburbExample: T("例如 Box Hill", "e.g. Box Hill"), addrExample: T("地址，例如 10 Station St, Box Hill 或 5/10 Station Street Box Hill", "Address, e.g. 10 Station St, Box Hill or 5/10 Station Street Box Hill"), schoolExample: T("公立学校名，例如 Balwyn High", "Government school name, e.g. Balwyn High"),
        schoolHint: T("只留下在这所学校学区（school zone）里的房子（按教育部公布的学区边界）", "Only keep homes in this school's zone (the department's published boundaries)"),
        mapHint: T("洪水区是规划里的洪水覆盖区（LSIO、SBO、FO），只包括做过洪水研究的地方。规划分区、地块边界和遗产要放大到街区才会显示，学校要放大一点才显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。", "Flood areas are the planning scheme's flood overlays (LSIO, SBO, FO), which only cover places that have had a flood study. Zoning, lot boundaries and heritage appear when you zoom in to street level; schools appear when you zoom in a little. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
  QLD: { code: "QLD", label: T("昆州 QLD", "QLD"), title: T("昆州找房助手", "Queensland home finder"), slug: "qld", avgName: T("昆州平均", "Queensland average"), revenue: "QRO", crimeBy: "suburb", zones: true,
        zoneWord: "school catchment", edu: T("昆州教育部", "Queensland Department of Education"), finder: { t: "EdMap", u: "https://www.qgso.qld.gov.au/maps/edmap/" },
        selName: T("Queensland Academies（申请入学，没有学区）", "Queensland Academies (entry by application, no catchment)"),
        crimeLink: { t: T("昆州警察局犯罪地图和统计", "Queensland Police crime maps and statistics"), u: "https://www.police.qld.gov.au/maps-and-statistics" },
        center: [-27.47, 153.02], dir: "data/househunt/qld/",
        files: { suburbs: "suburbs.json", schools: "schools.json", crime: "crime.json", catchIndex: "catchments/index.json", prices: "prices.json" },
        suburbExample: T("例如 Taringa", "e.g. Taringa"), addrExample: T("地址，例如 15 Morrow St, Taringa 或 5/15 Morrow Street Taringa", "Address, e.g. 15 Morrow St, Taringa or 5/15 Morrow Street Taringa"), schoolExample: T("州立学校名，例如 Indooroopilly State High", "State school name, e.g. Indooroopilly State High"),
        schoolHint: T("只留下在这所学校学区（catchment）里的房子（按教育部公布的学区边界）", "Only keep homes in this school's catchment (the department's published boundaries)"),
        mapHint: T("洪水区：浅蓝 = 州政府的粗略洪泛区；布里斯班市内放大后显示市政府的洪水规划区（深蓝）。山火易发区颜色越深越危险。地块边界和遗产要放大到街区才会显示，学校要放大一点才显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。", "Flood areas: light blue = the state's rough floodplain map; inside Brisbane, zoom in to see the council's flood planning areas (dark blue). Darker bushfire colours mean higher risk. Lot boundaries and heritage appear when you zoom in to street level; schools appear when you zoom in a little. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
  SA: { code: "SA", label: T("南澳 SA", "SA"), title: T("南澳找房助手", "SA home finder"), slug: "sa", avgName: T("南澳平均", "SA average"), revenue: "RevenueSA", crimeBy: "suburb", zones: true,
        zonesPartial: true, noLots: true, aerialLabel: T("地块图", "Lot map"),
        zoneWord: "school zone", edu: T("南澳教育部", "SA Department for Education"),
        finder: { t: T("教育部 school zone 查询", "Department for Education school zone search"), u: "https://www.education.sa.gov.au/parents-and-families/enrol-school-or-preschool/find-school-zone-or-catchment-area" },
        crimeLink: { t: T("南澳警察局犯罪统计", "SA Police crime statistics"), u: "https://www.police.sa.gov.au/about-us/crime-statistics-map" },
        center: [-34.93, 138.60], dir: "data/househunt/sa/",
        files: { suburbs: "suburbs.json", schools: "schools.json", crime: "crime.json", catchIndex: "catchments/index.json", overlayIndex: "overlays/index.json", prices: "prices.json" },
        suburbExample: T("例如 Norwood", "e.g. Norwood"), addrExample: T("地址，例如 12 Fisher St, Norwood 或 4/5A Fisher Street Norwood", "Address, e.g. 12 Fisher St, Norwood or 4/5A Fisher Street Norwood"), schoolExample: T("公立学校名，例如 Glenunga International", "Government school name, e.g. Glenunga International"),
        schoolHint: T("只留下在这所学校学区里的房子（南澳只有一部分热门学校有学区；没有学区的学校按最近的算）", "Only keep homes in this school's zone (only some popular SA schools have zones; for schools without one, the nearest school counts)"),
        mapHint: T("南澳政府没有公开的航拍图和地块数据：「地块图」是南澳政府的街道图，放大后能看到每块地的边界和门牌号。洪水区：深蓝 = 有详细洪水研究的地方，浅蓝 = 一般洪水风险。山火区颜色越深越危险，遗产要放大到街区才会显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。", "The SA Government doesn't publish aerial photos or lot data: the \"Lot map\" is the SA Government's street map, which shows each lot's boundary and street number when you zoom in. Flood areas: dark blue = places with a detailed flood study, light blue = general flood risk. Darker bushfire colours mean higher risk; heritage appears when you zoom in to street level. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
  TAS: { code: "TAS", label: T("塔州 TAS", "TAS"), title: T("塔州找房助手", "Tasmania home finder"), slug: "tas", avgName: T("塔州平均", "Tasmanian average"), revenue: "SRO Tasmania", crimeBy: "none", zones: false,
        liveSchools: true, edu: T("塔州教育部", "Tasmanian Department for Education"),
        finder: { t: "Find your local school", u: "https://www.decyp.tas.gov.au/learning/find-your-local-school/" },
        crimeLink: { t: T("塔州警察局犯罪统计（只有全州的）", "Tasmania Police crime statistics (statewide only)"), u: "https://www.police.tas.gov.au/about-us/corporate-documents/crime-statistics-supplement/" },
        center: [-42.88, 147.32], dir: "data/househunt/tas/",
        files: { suburbs: "suburbs.json", prices: "prices.json" },
        suburbExample: T("例如 Sandy Bay", "e.g. Sandy Bay"), addrExample: T("地址，例如 1 Queen St, Sandy Bay 或 13/5 Beach Road Sandy Bay", "Address, e.g. 1 Queen St, Sandy Bay or 13/5 Beach Road Sandy Bay"), schoolExample: T("公立学校名，例如 Taroona High", "Government school name, e.g. Taroona High"),
        schoolHint: T("只留下「最近的公立学校就是它」的房子（按直线距离；塔州的学区图没有公开）", "Only keep homes whose nearest government school is this one (straight-line distance; Tasmania's intake area map isn't published)"),
        mapHint: T("洪水区：深蓝 = 市政府规划的洪水易发区，浅蓝 = SES 全州洪水图里百年一遇洪水淹到的范围（按模型计算）。规划分区、遗产、滑坡和地块边界要放大到街区才会显示，学校要放大一点才显示。圆圈数字是候选房源：绿 = 符合条件，红 = 不符合。",
                   "Flood areas: dark blue = council flood-prone areas in the planning scheme, light blue = land reached by a 1-in-100-year flood on the SES statewide flood map (modelled). Zoning, heritage, landslip and lot boundaries appear when you zoom in to street level; schools appear when you zoom in a little. Numbered circles are your shortlist: green = matches, red = doesn't match.") },
};

// 风水：计算在 assets/fengshui.js（和风水页共用）。assets/fengshui.js 没加载到时，这里显示「以后添加」
// 每个候选房源的风水结果存在 c.fengshui（不放在 c.checks 里：风水要查 OpenStreetMap 和地形，比较慢，
// 所以在其他检查做完以后在后台一间一间地查，不耽误其他检查先显示出来）
const FS = window.FengShui || null;
const FS_READY = !!(FS && FS.ready);
const FENGSHUI_LAYER = { id: "fengshui", name: T("风水", "Feng shui"), later: !FS_READY, custom: "fengshui", minZoom: 15 };
const fsBusy = new Set();   // 正在查风水的候选房源 id
function fengshuiResult(c) {
  return c.fengshui || { level: "pending", text: T("查询中…（风水要查周边路网和地形，会慢一点）", "Checking… (feng shui looks up nearby streets and terrain, so it takes a little longer)") };
}
// 风水页调过朝向 / 建成年份，或者语言换了、上次查失败、评分规则改过（r.v 是当时的规则版本）：要重新查
function fsNeedsRefresh(c) {
  const r = c.fengshui;
  if (!r || r.level === "err" || (r.lang || "zh") !== GEP.lang || (r.v || 1) !== (FS.scoreVersion || 1)) return true;
  const ov = FS.hhOverride(c.id) || {}, d = r.fs || {};
  const ovFacing = ov.facing != null ? Math.round(ov.facing * 10) / 10 : null, usedFacing = d.how === "manual" ? d.facing : null;
  const ovYear = parseInt(ov.year, 10) > 1800 ? parseInt(ov.year, 10) : null;
  return ovFacing !== usedFacing || ovYear !== (d.year ?? null);
}
async function refreshFengshui(id, regionHint) {
  if (!FS_READY || fsBusy.has(id)) return;
  const reg0 = regionHint || state.region;
  const c0 = findCand(reg0, id); if (!c0) return;
  const region = c0.region || reg0;
  fsBusy.add(id);
  let r;
  try { r = await FS.check(c0); }
  catch (e) { r = { level: "err", text: T("风水数据暂时查不到（地图服务器忙），稍后点「重新检查」", "Feng shui data is unavailable right now (map servers busy); try 'Check again' later"), detail: String(e.message || e) }; }
  fsBusy.delete(id);
  // 查的时候可能已经换了州或买 / 租：直接在那个州的候选房源里找；正在显示的才重画
  const live = findCand(region, id); if (!live) return;
  live.fengshui = { ...r, lang: GEP.lang, at: today() };
  saveState();
  if (state.candidates.includes(live)) {
    renderCandidates(); refreshFsLayer();
    if (popupCandId === id && candPopup && candPopup.isOpen()) showCandidateOnMap(id, false);
  }
}
function syncFengshui() {
  if (!FS_READY) return;
  for (const c of state.candidates) if (c.checks && fsNeedsRefresh(c)) refreshFengshui(c.id);
}
const refreshFsLayer = () => { const l = overlayLayers && overlayLayers.fengshui; if (l && l.refresh && l._map) l.refresh(); };

// 地图上可以打开的图层（以后加犯罪率等，在这里加一行即可）
// style：自己定颜色（政府地图默认的洪水颜色太淡，看不清）。颜色是 [红, 绿, 蓝, 透明度 0–255]
const fillSym = (fill, line, width = 1) => ({ type: "esriSFS", style: "esriSFSSolid", color: fill,
  outline: { type: "esriSLS", style: "esriSLSSolid", color: line, width } });
const simple = sym => ({ type: "simple", symbol: sym });
const FLOOD_COMMON = "ext_type IN ('1 in 5 (20%) AEP floodplain','1 in 10 (10%) AEP floodplain','1 in 20 (5%) AEP floodplain'," +
  "'1 in 25 (4%) AEP floodplain','1 in 50 (2%) AEP floodplain','1 in 100 (1%) AEP floodplain','Designated flood event floodplain','Maximum channel capacity')";
const OVERLAYS_WA = [
  { id: "flood", name: T("洪水区", "Flood areas"), service: "Water", color: "#2f6fd6", style: [
      { layer: 23, renderer: { type: "uniqueValue", field1: "ext_type", defaultSymbol: fillSym([47, 111, 214, 110], [30, 80, 190, 220]),
          uniqueValueInfos: [{ value: "Floodway", symbol: fillSym([25, 50, 150, 150], [20, 40, 130, 240], 1.2) }] } },
      { layer: 21, where: FLOOD_COMMON, renderer: simple(fillSym([47, 111, 214, 70], [30, 80, 190, 160], 0.8)) }] },
  { id: "fire", name: T("山火易发区", "Bushfire prone"), service: "Bush_Fire_Prone_Areas", color: "#e000b0", style: [
      { layer: 23, renderer: simple(fillSym([224, 0, 176, 70], [190, 0, 150, 200], 0.8)) }] },
  { id: "noise", name: T("交通噪音区", "Transport noise"), service: "Property_and_Planning", color: "#e08a00", style: [
      { layer: 100, renderer: simple(fillSym([240, 140, 0, 55], [200, 110, 0, 180], 0.8)) }] },
  { id: "contam", name: T("污染场地", "Contaminated sites"), service: "Environment", color: "#c62828", style: [
      { layer: 5, renderer: simple(fillSym([200, 40, 40, 110], [160, 20, 20, 230], 1)) }] },
  { id: "heritage", name: T("遗产", "Heritage"), service: "People_and_Society", color: "#8d5a2b", minZoom: 15, style: [
      { layer: 7, renderer: simple(fillSym([141, 90, 43, 90], [110, 70, 30, 230], 1)) },
      { layer: 16, renderer: simple(fillSym([141, 90, 43, 70], [110, 70, 30, 200], 1)) },
      { layer: 15, renderer: simple(fillSym([141, 90, 43, 35], [110, 70, 30, 160], 1)) }] },
  { id: "cadastre", name: T("地块边界", "Lot boundaries"), service: "Property_and_Planning", layers: "2", minZoom: 16 },
  { id: "rcode", name: T("R-Code 密度", "R-Code density"), service: "Property_and_Planning", layers: "111", minZoom: 15 },
  // custom：不是政府地图图片，而是网页自己用 data/househunt/ 里的数据画的
  { id: "crime", name: T("犯罪率（警区）", "Crime (police districts)"), custom: "crime", color: "#e34948" },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
const OVERLAYS_NSW = [
  { id: "flood", name: T("洪水规划区", "Flood planning"), url: NSW_PLAN + "/ePlanning/Planning_Portal_Hazard/MapServer", color: "#2f6fd6", style: [
      { layer: 230, where: "UPPER(LAY_CLASS) LIKE '%FLOOD%'", renderer: simple(fillSym([47, 111, 214, 100], [30, 80, 190, 220], 1)) }] },
  { id: "fire", name: T("山火易发区", "Bushfire prone"), url: NSW_PLAN + "/ePlanning/Planning_Portal_Hazard/MapServer", color: "#e000b0", style: [
      { layer: 229, renderer: simple(fillSym([224, 0, 176, 60], [190, 0, 150, 190], 0.8)) }] },
  { id: "zoning", name: T("规划分区", "Zoning"), url: NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer", layers: "2", minZoom: 15 },
  { id: "heritage", name: T("遗产", "Heritage"), url: NSW_PLAN + "/Planning/EPI_Primary_Planning_Layers/MapServer", color: "#8d5a2b", minZoom: 15, style: [
      { layer: 0, renderer: simple(fillSym([141, 90, 43, 60], [110, 70, 30, 210], 1)) }] },
  { id: "cadastre", name: T("地块边界", "Lot boundaries"), url: NSW_SPATIAL + "/NSW_Land_Parcel_Property_Theme/MapServer", layers: "8", minZoom: 16 },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
// 维州：图层来自 Vicmap 的 WMS。cql = 只画哪些（例如只画洪水覆盖区），sld = 自己定颜色
const VIC_FLOOD_CODES = ["LSIO", "SBO", "FO", "RFO"];
const cqlCodes = codes => codes.map(c => `zone_code LIKE '${c}%'`).join(" OR ");
const vicSld = (layer, fill, line, opacity) => `<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">` +
  `<NamedLayer><Name>${layer}</Name><UserStyle><FeatureTypeStyle><Rule><PolygonSymbolizer><Fill><CssParameter name="fill">${fill}</CssParameter>` +
  `<CssParameter name="fill-opacity">${opacity}</CssParameter></Fill><Stroke><CssParameter name="stroke">${line}</CssParameter>` +
  `<CssParameter name="stroke-width">1</CssParameter></Stroke></PolygonSymbolizer></Rule></FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>`;
const PLAN_OV = "open-data-platform:plan_overlay", VIC_BPA = "open-data-platform:bushfire_prone_area", VIC_PARCEL = "open-data-platform:v_parcel_mp";
const OVERLAYS_VIC = [
  { id: "flood", name: T("洪水覆盖区", "Flood overlays"), color: "#2f6fd6", wms: { layers: PLAN_OV, cql: cqlCodes(VIC_FLOOD_CODES), sld: vicSld(PLAN_OV, "#2f6fd6", "#1e50be", 0.4) } },
  { id: "fire", name: T("山火易发区", "Bushfire prone"), color: "#e000b0", wms: { layers: VIC_BPA, sld: vicSld(VIC_BPA, "#e000b0", "#be0096", 0.22) } },
  { id: "zoning", name: T("规划分区", "Zoning"), minZoom: 15, wms: { layers: "open-data-platform:plan_zone" } },
  { id: "heritage", name: T("遗产", "Heritage"), color: "#8d5a2b", minZoom: 15, wms: { layers: PLAN_OV, cql: cqlCodes(["HO"]), sld: vicSld(PLAN_OV, "#8d5a2b", "#6e461e", 0.3) } },
  { id: "cadastre", name: T("地块边界", "Lot boundaries"), minZoom: 16, wms: { layers: VIC_PARCEL, sld: vicSld(VIC_PARCEL, "#ffffff", "#f59f00", 0) } },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
// 昆州：几种图层叠在一起（parts）：州政府地图图片、山火易发区瓦片、布里斯班市政府的要素（放大后按地图范围下载来画）
const OVERLAYS_QLD = [
  { id: "flood", name: T("洪水区", "Flood areas"), color: "#2f6fd6", parts: [
      { url: QADMIN, style: [{ layer: 15, renderer: simple(fillSym([47, 111, 214, 60], [30, 80, 190, 160], 0.8)) }] },
      { feature: LYB.riverFpa, color: "#1e50be", fill: 0.3, minZoom: 14 },
      { feature: LYB.creekFpa, color: "#1e50be", fill: 0.3, minZoom: 14 },
      { feature: LYB.overland, color: "#5b8def", fill: 0.2, minZoom: 15 }] },
  { id: "fire", name: T("山火易发区", "Bushfire prone"), color: "#e000b0", parts: [{ tiles: LYQ.bpaTiles + "/tile/{z}/{y}/{x}", opacity: 0.45 }] },
  { id: "heritage", name: T("遗产和风貌", "Heritage and character"), color: "#8d5a2b", parts: [
      { url: QADMIN, minZoom: 15, style: [{ layer: 78, renderer: simple(fillSym([141, 90, 43, 100], [110, 70, 30, 230], 1)) }] },
      { feature: LYB.character, color: "#b08850", fill: 0.12, minZoom: 15 }] },
  { id: "cadastre", name: T("地块边界", "Lot boundaries"), url: QLPPF, layers: "8", minZoom: 16 },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
// 南澳：洪水、分区是政府地图图片；山火、遗产按 data/househunt/sa/overlays/ 里的数据自己画（local = 覆盖区简写 → 颜色）
const SA_FIRE_COLORS = { BH: "#8b0000", BM: "#e60000", BG: "#ff8c00", BU: "#ffb347", BR: "#f0d080", BO: "#f2e2a0" };
const SA_HERITAGE_COLORS = { SHP: "#6e461e", SHA: "#8d5a2b", LHP: "#8d5a2b", HA: "#b08850", CA: "#c9a56b", CPD: "#d9c49a" };
const OVERLAYS_SA = [
  { id: "flood", name: T("洪水区", "Flood areas"), color: "#2f6fd6", parts: [{ url: LYS.flood, style: [
      { layer: 8, renderer: simple(fillSym([90, 140, 230, 40], [60, 110, 210, 110], 0.6)) },
      { layer: 7, renderer: simple(fillSym([47, 111, 214, 70], [30, 80, 190, 160], 0.8)) },
      { layer: 6, renderer: simple(fillSym([25, 60, 170, 120], [20, 50, 150, 230], 1)) }] }] },
  { id: "fire", name: T("山火区", "Bushfire areas"), color: "#e000b0", parts: [{ local: SA_FIRE_COLORS, minZoom: 11, fill: 0.3 }] },
  { id: "zoning", name: T("规划分区", "Zoning"), url: LYS.base, layers: "2", minZoom: 15 },
  { id: "heritage", name: T("遗产和风貌", "Heritage and character"), color: "#8d5a2b", parts: [{ local: SA_HERITAGE_COLORS, minZoom: 14, fill: 0.35 }] },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
// 塔州：都是 theLIST 的地图图片。规划覆盖区（图层 14）按 CODE_NO 选画哪一种：12 洪水易发区、13 山火易发区、15 滑坡、6 本地遗产；
// Kingborough 的临时规划（图层 3）一起画。SES 洪水图是栅格，用服务自己的颜色
const OVERLAYS_TAS = [
  { id: "flood", name: T("洪水区", "Flood areas"), color: "#2f6fd6", parts: [
      { url: LYT.flood, layers: "12,13", opacity: 0.45 },   // SES 洪水图把河口也画成深蓝，淡一点
      { url: LYT.planning, style: [{ layer: 14, where: "CODE_NO=12", renderer: simple(fillSym([25, 60, 170, 110], [20, 50, 150, 220], 1)) }] }] },
  { id: "fire", name: T("山火易发区", "Bushfire prone"), color: "#e000b0", parts: [{ url: LYT.planning, style: [
      { layer: 14, where: "CODE_NO=13", renderer: simple(fillSym([224, 0, 176, 60], [190, 0, 150, 190], 0.8)) },
      { layer: 3, where: "O_CODE='120.FRE'", renderer: simple(fillSym([224, 0, 176, 60], [190, 0, 150, 190], 0.8)) }] }] },
  { id: "zoning", name: T("规划分区", "Zoning"), url: LYT.planning, layers: "13,4", minZoom: 15 },
  { id: "landslip", name: T("滑坡区", "Landslip"), color: "#a0522d", parts: [{ url: LYT.planning, minZoom: 13, style: [
      { layer: 14, where: "CODE_NO=15", renderer: { type: "uniqueValue", field1: "OV_NAME", defaultSymbol: fillSym([190, 120, 60, 60], [160, 90, 30, 170], 0.6),
          uniqueValueInfos: [{ value: "High landslip hazard band", symbol: fillSym([140, 40, 20, 140], [110, 30, 10, 230], 1) },
                             { value: "Medium-active landslip hazard band", symbol: fillSym([170, 70, 30, 110], [140, 50, 20, 220], 0.8) },
                             { value: "Medium landslip hazard band", symbol: fillSym([185, 100, 45, 90], [160, 80, 30, 200], 0.8) }] } },
      { layer: 3, where: "O_CODE='120.LDS'", renderer: simple(fillSym([170, 70, 30, 90], [140, 50, 20, 200], 0.8)) }] }] },
  { id: "heritage", name: T("遗产", "Heritage"), color: "#8d5a2b", parts: [
      { url: LYT.heritage, minZoom: 15, style: [{ layer: 0, renderer: simple(fillSym([141, 90, 43, 100], [110, 70, 30, 230], 1)) }] },
      { url: LYT.planning, minZoom: 15, style: [
        { layer: 14, where: "CODE_NO=6", renderer: simple(fillSym([141, 90, 43, 50], [110, 70, 30, 190], 1)) },
        { layer: 3, where: "O_CODE='120.HER'", renderer: simple(fillSym([141, 90, 43, 40], [110, 70, 30, 170], 1)) }] }] },
  { id: "cadastre", name: T("地块边界", "Lot boundaries"), url: LYT.cadastre, layers: "38", minZoom: 16 },
  { id: "schools", name: T("学校", "Schools"), custom: "schools", color: "#2a78d6", minZoom: 12 },
  FENGSHUI_LAYER,
];
const overlaysFor = code => ({ WA: OVERLAYS_WA, NSW: OVERLAYS_NSW, VIC: OVERLAYS_VIC, QLD: OVERLAYS_QLD, SA: OVERLAYS_SA, TAS: OVERLAYS_TAS })[code];
// 新州"洪水规划图"图层里还混有文化景观区等其他类别，只取跟洪水有关的
const NSW_FLOOD_WHERE = "UPPER(LAY_CLASS) LIKE '%FLOOD%'";
// 犯罪率跟平均（西澳：珀斯都会区；新州：全州）比，分 5 档（1 = 跟平均一样）。蓝 = 低，灰 = 接近，红 = 高
const CRIME_CLASSES = [
  { max: 0.75, rel: T("明显低于", "well below"), short: T("明显偏低", "Well below average"), color: "#256abf", level: "ok" },
  { max: 0.9, rel: T("低于", "below"), short: T("偏低", "Below average"), color: "#86b6ef", level: "ok" },
  { max: 1.1, rel: T("接近", "close to"), short: T("接近平均", "Close to average"), color: "#898781", level: "info" },
  { max: 1.25, rel: T("高于", "above"), short: T("偏高", "Above average"), color: "#f0a09f", level: "warn" },
  { max: Infinity, rel: T("明显高于", "well above"), short: T("明显偏高", "Well above average"), color: "#e34948", level: "warn" },
];
// 地图上学校圆点的颜色
const SCHOOL_COLORS = { P: "#2a78d6", S: "#eb6834", private: "#1baf7a" };
// 把上面的 style 变成地图服务认识的参数
function overlayParams(o) {
  if (!o.style) return `format=png32&transparent=true&layers=show:${o.layers}`;
  const dyn = o.style.map(s => ({ id: s.layer, source: { type: "mapLayer", mapLayerId: s.layer },
    ...(s.where ? { definitionExpression: s.where } : {}), drawingInfo: { renderer: s.renderer } }));
  return "format=png32&transparent=true&dynamicLayers=" + encodeURIComponent(JSON.stringify(dyn));
}

const TYPES = GEP.en ? { house: "House", unit: "Apartment / unit", townhouse: "Townhouse", villa: "Villa", land: "Land" }
                     : { house: "独立屋", unit: "公寓 / 单元", townhouse: "联排", villa: "Villa", land: "土地" };
const DOMAIN_TYPE = { house: "house", unit: "apartment-unit-flat", townhouse: "town-house", villa: "villa", land: "vacant-land" };
const REA_TYPE = { house: "house", unit: "unit+apartment", townhouse: "townhouse", villa: "villa", land: "land" };
const PRICE_STEPS = [300000, 350000, 400000, 450000, 500000, 550000, 600000, 650000, 700000, 750000, 800000, 850000,
  900000, 950000, 1000000, 1100000, 1200000, 1300000, 1500000, 1750000, 2000000, 2500000, 3000000];
const LAND_STEPS = [200, 300, 400, 500, 600, 700, 800, 1000, 1500, 2000, 4000];
// 租房（2026-12-07 加入）：价格是每周租金
const RENT_STEPS = [200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1100, 1200, 1400, 1600, 1800, 2000, 2500, 3000];
const rentLabel = v => "$" + Math.round(v).toLocaleString("en-US") + T("/周", "/wk");
// "650"、"$650 pw"、"650/周"、"每周650" → 650
const parseRent = s => parseMoney(String(s == null ? "" : s).toLowerCase().replace(/每周|一周|per\s*week|a\s*week|\/\s*周|\/\s*w(ee)?k|p\/?w|周$/g, ""));

// R-Codes：每户平均占地面积（平方米），用来粗算一块地能不能再分
const R_AVG = { "R10": 1000, "R12.5": 800, "R15": 666, "R17.5": 571, "R20": 450, "R25": 350, "R30": 300,
  "R35": 260, "R40": 220, "R50": 180, "R60": 150 };
const ZONE_CN = GEP.en ? {} : {   // 英文网页直接显示原来的英文名
  "Residential": "住宅区", "Mixed use": "混合用途区", "Centre": "中心区", "Local centre": "本地中心区",
  "Neighbourhood centre": "社区中心区", "District centre": "区域中心区", "Commercial": "商业区",
  "Light industry": "轻工业区", "Industrial": "工业区", "General industry": "工业区", "Rural": "乡村",
  "Rural residential": "乡村住宅区", "Special use": "特殊用途区", "Urban development": "城市开发区",
  "Development": "开发区", "Public open space": "公共绿地", "Private community purposes": "私人社区用途",
  "Public purposes": "公共用途", "Local road": "道路"
};
const REGION_CN = GEP.en ? {} : {   // 英文网页直接显示原来的英文名
  "Urban": "城市区", "Urban deferred": "待开发城市区", "Rural": "乡村", "Industrial": "工业区", "Central city area": "市中心区",
  "Regional open space": "区域公共绿地", "Parks and recreation": "公园和休闲用地", "Primary regional roads": "主要区域道路",
  "Other regional roads": "其他区域道路", "Railways": "铁路", "Public purposes": "公共用途", "Waterways": "水道",
  "State forests": "州立森林", "Water catchments": "集水区", "Port installations": "港口"
};
const CONTAM_CN = GEP.en ? {} : {   // 英文网页直接显示原来的英文名
  "Contaminated - remediation required": "污染，需要治理", "Contaminated - restricted use": "污染，限制用途",
  "Remediated for restricted use": "已治理（限制用途）", "Possibly contaminated - investigation required": "可能污染，需要调查",
  "Not contaminated - unrestricted use": "没有污染", "Decontaminated": "已清除污染"
};
const NOISE_CN = GEP.en ? {} : {   // 英文网页直接显示原来的英文名
  "Strategic freight and/or major traffic route": "主要货运 / 交通干道", "Other significant freight/traffic route": "重要货运 / 交通道路",
  "Metropolitan passenger railway": "城市客运铁路", "Proposed metropolitan passenger railway": "规划中的客运铁路",
  "Freight railway": "货运铁路", "Proposed strategic freight route": "规划中的货运干道"
};
const STREET_TYPES = {
  STREET: "ST", ST: "ST", ROAD: "RD", RD: "RD", AVENUE: "AV", AVE: "AV", AV: "AV", WAY: "WAY", CRESCENT: "CR", CRES: "CR", CR: "CR",
  PARADE: "PDE", PDE: "PDE", DRIVE: "DR", DR: "DR", PLACE: "PL", PL: "PL", COURT: "CT", CT: "CT", TERRACE: "TCE", TCE: "TCE",
  HIGHWAY: "HWY", HWY: "HWY", LANE: "LANE", LN: "LANE", CLOSE: "CL", CL: "CL", BOULEVARD: "BVD", BOULEVARDE: "BVD", BLVD: "BVD", BVD: "BVD",
  LOOP: "LOOP", GARDENS: "GDNS", GDNS: "GDNS", GROVE: "GR", GR: "GR", ESPLANADE: "ESP", ESP: "ESP", MEWS: "MEWS", RISE: "RISE",
  VIEW: "VIEW", VISTA: "VSTA", CIRCUIT: "CCT", CCT: "CCT", CIRCLE: "CIR", RETREAT: "RTT", LINK: "LINK", SQUARE: "SQ", SQ: "SQ",
  PROMENADE: "PROM", PARKWAY: "PWY", HEIGHTS: "HTS", HILL: "HILL", GLADE: "GLDE", GREEN: "GRN", GATE: "GTE", ENTRANCE: "ENT",
  CHASE: "CH", CONCOURSE: "CON", COVE: "COVE", BEND: "BEND", TRAIL: "TRL", TURN: "TURN", WALK: "WALK", PATH: "PATH",
  APPROACH: "APP", ALLEY: "ALLY", JUNCTION: "JNC", MALL: "MALL", MEANDER: "MNDR", OUTLOOK: "OTLK", RIDGE: "RDGE", CREST: "CRST", GRANGE: "GRA"
};

// ============================================================
//  保存在这台设备上的数据（条件、候选房源、贷款设置）
// ============================================================
// 简写（ST）→ 全称（STREET）：新州的地址库用全称
const STREET_FULL = {};
for (const [word, abbr] of Object.entries(STREET_TYPES)) if (word !== abbr && word.length > (STREET_FULL[abbr] || "").length) STREET_FULL[abbr] = word;

const STORE_KEY = "ge_p_househunt";
// 每个州各自一份：找房条件、候选房源。租房（2026-12-07 加入）在每个州里另有一份 regions[州].rent，和买房的互不影响
// （风水页、命理页读 regions[州].candidates 和 regions[州].rent.candidates）
const newCriteria = () => ({ suburbs: [], nearby: false, mode: "buy", types: [], minPrice: 0, maxPrice: 0, beds: 0, baths: 0, cars: 0,
              minLand: 0, maxLand: 0, build: "all", keywords: "", excludeOffer: false, strata: "any", flood: "any", fire: "any",
              crime: "any", primaryKm: 0, secondaryKm: 0, targets: [],
              budgetKind: "" });   // 「按预算找区」看独立屋（h）还是联排 / 单元房（u）的中位价；空 = 按上面选的房型
// 租房的条件：minPrice / maxPrice 是每周租金，mode 固定是 "rent"；pets、furnished = 只看可以养宠物、带家具的（只放进 Domain 链接）
const newBucket = rent => ({ criteria: rent ? { ...newCriteria(), mode: "rent", pets: false, furnished: false } : newCriteria(), candidates: [], nextNo: 1 });
const newRegionState = () => ({ ...newBucket(false), rent: newBucket(true) });
// 各州共用：买房还是租房、贷款设置、租房成本设置、界面设置
const DEFAULT_STATE = {
  region: "WA",
  tenure: "buy",
  regions: { WA: newRegionState(), NSW: newRegionState(), VIC: newRegionState(), QLD: newRegionState(), SA: newRegionState(), TAS: newRegionState() },
  loan: { price: 0, depositPct: 20, rate: null, years: 30, firstHome: false, ppr: true, land: false, other: 3000,
          // 持有成本、买 / 租对比（2026-12-09 加入）：null = 用默认（估计）。from = 从哪个候选房源「详细计算」带过来的（id）
          // 这间房自己的数字：strata（有没有）、grv、rates、water、levy、ins、rentWk（类似房子的周租）；假设：kl（每年用水）、maint（维修 %）、bld（房子本身占房价 %）、opp（存款利率 %）、stay（住几年）
          from: "", strata: false, grv: null, rates: null, water: null, levy: null, ins: null, rentWk: null, kl: null, maint: null, bld: null, opp: null, stay: null },
  rentCost: { rent: 0, income: 0, pet: false },   // ④ 租房成本：每周租金（0 = 用 ① 的最高租金）、家庭税前年收入、有没有宠物
  ui: { overlays: { flood: true, fire: true }, basemap: "street", onlyMatch: false, sort: "no",
        // ⑤ 面积换算：数字按所选单位存（landU 等是 AREA_UNITS 的 id），from = 从哪个候选房源带入的
        area: { from: "", price: null, land: null, landU: "m2", floor: null, floorU: "m2", inner: null, innerU: "m2" } }
};
let state;
const isRent = () => !!state && state.tenure === "rent";
// 某个州买房或租房的那一份：{ criteria, candidates, nextNo }
const bucket = (region = state.region, tenure = state.tenure) => tenure === "rent" ? state.regions[region].rent : state.regions[region];
// 在某个州的候选房源里找（买房、租房的都找）：查询期间可能已经换了州或买 / 租
const findCand = (region, id) => { const r = state.regions[region]; return r ? [...r.candidates, ...r.rent.candidates].find(x => x.id === id) || null : null; };
// state.criteria / state.candidates / state.nextNo 指向当前州、当前（买房 / 租房）的那一份（不单独保存）
function bindRegion() {
  for (const k of ["criteria", "candidates", "nextNo"])
    Object.defineProperty(state, k, { configurable: true, enumerable: false,
      get: () => bucket()[k], set: v => { bucket()[k] = v; } });
}
function mergeBucket(saved, rent) {
  const def = newBucket(rent);
  if (!saved) return def;
  const criteria = { ...def.criteria, ...(saved.criteria || {}) };
  criteria.mode = rent ? "rent" : criteria.mode === "sold" ? "sold" : "buy";
  return { criteria, candidates: Array.isArray(saved.candidates) ? saved.candidates : [], nextNo: saved.nextNo || 1 };
}
function mergeRegion(saved) { return { ...mergeBucket(saved, false), rent: mergeBucket(saved && saved.rent, true) }; }
function loadState() {
  state = structuredClone(DEFAULT_STATE);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved) {
      state.loan = { ...state.loan, ...(saved.loan || {}) };
      state.rentCost = { ...state.rentCost, ...(saved.rentCost || {}) };
      state.ui = { ...state.ui, ...(saved.ui || {}) };
      if (saved.regions) for (const code of Object.keys(REGIONS)) state.regions[code] = mergeRegion(saved.regions[code]);
      else state.regions.WA = mergeRegion(saved);   // 以前（只有西澳时）的保存格式
      if (REGIONS[saved.region]) state.region = saved.region;
    }
  } catch (e) {}
  // 买房还是租房：<head> 里的小脚本已经按保存的选择和网址（#rent / #buy）定好
  state.tenure = document.documentElement.dataset.tenure === "rent" ? "rent" : "buy";
  let renumbered = false;
  for (const code of Object.keys(REGIONS)) for (const rs of [state.regions[code], state.regions[code].rent]) {
    for (const c of rs.candidates) c.region = code;
    if (renumber(rs)) renumbered = true;
  }
  bindRegion();
  if (renumbered) saveState();   // 以前删过候选房源、编号有空号的：重新编好马上存回去（风水页读到的编号也就一样了）
}
// 候选房源的编号：每个州从 1 开始连续编。删掉一间以后，后面的往前补上（删了 1、2，原来的 3、4 变成 1、2），新加的接在最后。
// 按原来的编号排（编号一样时保持原来的先后）；地图上的数字、风水页显示的编号都跟着变，换的只是编号，候选房源的 id 不变
function renumber(rs) {
  const key = c => Number.isFinite(c.no) ? c.no : Infinity, pos = new Map(rs.candidates.map((c, i) => [c, i]));
  const before = rs.candidates.map(c => c.no).join() + "|" + rs.nextNo;
  rs.candidates.sort((a, b) => (key(a) - key(b)) || pos.get(a) - pos.get(b));
  rs.candidates.forEach((c, i) => { c.no = i + 1; });
  rs.nextNo = rs.candidates.length + 1;
  return rs.candidates.map(c => c.no).join() + "|" + rs.nextNo !== before;
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }
const R = () => REGIONS[state.region];   // 当前州的设置

let SUBURBS = [], SUBURB_NAMES = new Set(), RATES = null;
// 当前州的学校名单、犯罪统计、（西澳）警区归属和边界、（新州）学区索引。加载不到时是 null，相关功能显示"没有数据"
let SCHOOLS = null, CRIME = null, POLICE = null, POLICE_GEO = null, CATCH_INDEX = null, OVL_INDEX = null;   // OVL_INDEX：南澳的覆盖区切块索引
let PRICES = null;   // 区域房价（各州的 prices.json：ABS 按统计区 SA2 的成交中位价，见 scripts/update_suburb_prices.rb）
const DATA = {};   // 每个州加载过的数据（切换回来不用重新下载）

// ============================================================
//  小工具
// ============================================================
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const sq = s => String(s).replace(/'/g, "''");   // 查询条件里的单引号
const titleCase = s => String(s || "").toLowerCase().replace(/(^|[\s'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const money = v => v == null || !isFinite(v) ? "—" : "$" + Math.round(v).toLocaleString("en-US");
const kShort = v => "$" + (v >= 1000000 ? +(v / 1000000).toFixed(2) + "M" : Math.round(v / 1000) + "k");   // 英文：$750k、$1.2M
const wan = v => { if (GEP.en) return kShort(v); return +(v / 10000).toFixed(1) + " 万"; };   // 49.995 万显示成「50 万」，不是「50.0 万」
const priceLabel = v => GEP.en ? kShort(v) : wan(v) + "（$" + (v >= 1000000 ? (v / 1000000) + "M" : (v / 1000) + "k") + "）";
const today = () => new Date().toISOString().slice(0, 10);
// "75万" / "750k" / "$750,000" / "0.75m" → 750000
function parseMoney(s) {
  if (s == null) return null;
  const t = String(s).trim().toLowerCase().replace(/[$,\s]/g, "");
  if (!t) return null;
  const m = t.match(/^(\d+(?:\.\d+)?)(万|w|k|m)?$/);
  if (!m) return null;
  const mult = { "万": 10000, "w": 10000, "k": 1000, "m": 1000000 }[m[2]] || 1;
  return Math.round(Number(m[1]) * mult);
}
// 兼容中文输入法全角句号/数字、逗号、百分号，避免 type="number" 删小数点被吞或卡步长
const cleanNumStr = v => String(v ?? "").trim()
  .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[。．]/g, ".").replace(/[＋]/g, "+").replace(/[－—]/g, "-")
  .replace(/[,，\s%]+/g, "");
const numOrNull = v => { const s = cleanNumStr(v); return (!s || !isFinite(Number(s))) ? null : Number(s); };
// 面积单位：每个单位是多少平方米。1 square = 100 平方英尺（澳洲建筑商常用）；1 坪 = 400/121 m²（台湾）；1 亩 = 10000/15 m²
const AREA_UNITS = [
  { id: "m2", m2: 1, re: /^(m2|m²|㎡|sqm|sq\.?m|平米|平方米|平|平方)$/, zh: "m²（平米）", en: "m²" },
  { id: "sqft", m2: 0.09290304, re: /^(sq\.?ft|sqfeet|squarefeet|ft2|ft²|平方英尺|平方呎|呎|尺)$/, zh: "平方英尺", en: "sq ft" },
  { id: "sq", m2: 9.290304, re: /^(sq|sqs|squares?)$/, zh: "squares", en: "squares" },
  { id: "ping", m2: 400 / 121, re: /^坪$/, zh: "坪", en: null },
  { id: "mu", m2: 10000 / 15, re: /^亩$/, zh: "亩", en: null },
  { id: "acre", m2: 4046.8564224, re: /^(acres?|ac|英亩)$/, zh: "英亩", en: "acres" },
  { id: "ha", m2: 10000, re: /^(ha|hectares?|公顷)$/, zh: "公顷", en: "hectares" },
];
const areaUnit = id => AREA_UNITS.find(u => u.id === id) || AREA_UNITS[0];
// "650" / "30 squares" / "2,000 sqft" / "60坪" → 平方米（保留一位小数）；看不懂返回 null。unit：没写单位时用哪个
function parseArea(s, unit = "m2") {
  const t = String(s ?? "").trim().toLowerCase().replace(/[,\s]/g, "");
  const m = t.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const u = m[2] ? AREA_UNITS.find(x => x.re.test(m[2])) : areaUnit(unit);
  return u ? Math.round(Number(m[1]) * u.m2 * 10) / 10 : null;
}

// ============================================================
//  政府地图服务查询
// ============================================================
// 查询一个 ArcGIS 图层（layerUrl 是完整网址）
async function arcQuery(layerUrl, params) {
  const u = new URL(`${layerUrl}/query`);
  const all = { f: "json", returnGeometry: false, outFields: "*", ...params };
  for (const [k, v] of Object.entries(all)) u.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  // 网址太长（例如带着整块地的边界）时有的服务器（维州 Vicmap）会拒绝，改成用表单发送
  const attempt = async ms => {
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), ms);
    try {
      const res = u.href.length > 1800 ? await fetch(`${layerUrl}/query`, { method: "POST", body: u.searchParams, signal: ac.signal })
                                       : await fetch(u, { signal: ac.signal });
      if (!res.ok) throw new Error(T("政府地图服务没有响应（", "The government map service did not respond (") + res.status + T("）", ")"));
      const j = await res.json();
      if (j.error) throw new Error(j.error.message || T("查询出错", "Query failed"));
      return j;
    } catch (e) {
      if (e.name === "AbortError") throw new Error(T("政府地图服务太久没有回应", "The government map service took too long to respond"));
      throw e;
    } finally { clearTimeout(timer); }
  };
  // 政府服务器有时连不上、有时会卡住（例如西澳的污染场地图层偶尔 20 秒没反应、最后报错）：
  // 第一次最多等 10 秒，不行就隔一下再试一次（第二次通常很快），第二次最多等 15 秒
  let j;
  try { j = await attempt(10000); }
  catch (e) { await new Promise(r => setTimeout(r, 800)); j = await attempt(15000); }
  return (j.features || []).map(f => ({ ...f.attributes, _geom: f.geometry }));
}
const slip = (layer, params) => arcQuery(`${SLIP}/${layer}`, params);   // 西澳政府地图服务（SLIP）
const atPoint = ([x, y], extra = {}) => ({ geometry: { x, y, spatialReference: { wkid: 4326 } }, geometryType: "esriGeometryPoint",
  inSR: 4326, spatialRel: "esriSpatialRelIntersects", ...extra });
const onArea = ring => ({ geometry: { rings: [ring], spatialReference: { wkid: 4326 } }, geometryType: "esriGeometryPolygon",
  inSR: 4326, spatialRel: "esriSpatialRelIntersects" });

// ---------- 地块形状的计算 ----------
function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// 地块里面的一个点（不规则地块的中心可能在地块外面，就横着找最宽的一段取中点）
function interiorPoint(ring) {
  const [ox, oy] = ring[0];
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const x0 = ring[i][0] - ox, y0 = ring[i][1] - oy, x1 = ring[i + 1][0] - ox, y1 = ring[i + 1][1] - oy, f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-16) return ring[0];
  cx = ox + cx / (3 * a); cy = oy + cy / (3 * a);
  if (pointInRing([cx, cy], ring)) return [cx, cy];
  const xs = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
    if ((y0 > cy) !== (y1 > cy)) xs.push(x0 + (cy - y0) * (x1 - x0) / (y1 - y0));
  }
  xs.sort((p, q) => p - q);
  let best = ring[0], w = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, cy]; }
  return best;
}
// 面积（平方米）：地块很小，用局部平面近似。带正负号的版本：ArcGIS 的外圈是顺时针、洞是逆时针，加起来就扣掉了洞
function ringAreaSigned(ring) {
  const lat0 = ring[0][1] * Math.PI / 180, R = 6378137;
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
    s += (x0 * Math.cos(lat0)) * y1 - (x1 * Math.cos(lat0)) * y0;
  }
  return s / 2 * (Math.PI / 180) ** 2 * R * R;
}
function ringArea(ring) { return Math.abs(ringAreaSigned(ring)); }
const geomArea = rings => Math.abs(rings.reduce((s, r) => s + ringAreaSigned(r), 0));
// 点在不在一个（可能有几圈、有洞的）多边形里
const inRings = (p, rings) => rings.filter(r => pointInRing(p, r)).length % 2 === 1;
// 一个建筑有多少在地块里面（0–1）：在建筑的范围里均匀取 20×20 个点来数。用来去掉隔壁的房子、只算跨界建筑在地块里的部分
function shareInLot(rings, lot) {
  const pts = rings.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), N = 20;
  let inB = 0, both = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = [x0 + (i + 0.5) * (x1 - x0) / N, y0 + (j + 0.5) * (y1 - y0) / N];
    if (inRings(p, rings)) { inB++; if (pointInRing(p, lot)) both++; }
  }
  return inB ? both / inB : 0;
}
// 稍微往里收一点（约 3%），避免只是"擦边"碰到旁边的区域也算进去
function shrinkRing(ring, [cx, cy]) { return ring.map(([x, y]) => [+(cx + (x - cx) * 0.97).toFixed(7), +(cy + (y - cy) * 0.97).toFixed(7)]); }
// 点太多时抽掉一些，避免查询网址太长
function simplifyRing(ring) {
  if (ring.length <= 80) return ring;
  const step = Math.ceil(ring.length / 80), out = ring.filter((_, i) => i % step === 0);
  out.push(ring[ring.length - 1]);
  return out;
}
// 一个地块可能有好几圈（例如中间有洞），用面积最大的那圈
const mainRing = geom => geom.rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a));
function siteFromRow(row) {
  // 南澳：只有门牌地址的点，没有地块边界
  if (!row._geom) return { pt: row._pt.map(v => +v.toFixed(7)), ring: null, area: null, units: row.strataLots || 0, unit: row.unit || null };
  const ring = simplifyRing(mainRing(row._geom));
  const pt = interiorPoint(ring);
  return { pt: pt.map(v => +v.toFixed(7)), ring: ring.map(p => [+p[0].toFixed(7), +p[1].toFixed(7)]), area: Math.round(ringArea(ring)),
           units: row.strataLots || 0, unit: row.unit || null };
}
const siteGeom = site => site.ring ? onArea(shrinkRing(site.ring, site.pt)) : atPoint(site.pt);

function formatAddress(a, unit) {
  unit = unit || a.unit;
  const num = a.road_number_1 ? (a.road_number_2 ? `${a.road_number_1}-${a.road_number_2}` : a.road_number_1)
            : (a.lot_number ? `Lot ${a.lot_number}` : "");
  const street = [a.road_name, a.road_type, a.road_suffix].filter(Boolean).map(titleCase).join(" ");
  return `${unit ? unit + "/" : ""}${num} ${street}, ${titleCase(a.locality)}`.replace(/^\s+/, "");
}

// ============================================================
//  隐藏信息检查（以后要加新的检查，在这里加一项即可）
//  每项返回 { level: ok 正常 / info 信息 / warn 注意 / bad 风险, text 一句话, detail 说明, flag 用于筛选 }
// ============================================================
const CHECKS = [
  {
    id: "strata", region: "WA", name: "Strata", main: true,
    async run(site) {
      if (!site.ring) return { level: "info", text: T("这里没有地块，无法判断", "No lot here, so this can't be checked") };
      const rows = await slip(LY.plan, atPoint(site.pt, { outFields: "plan_identifier,status" }));
      const id = r => r.plan_identifier.replace(/^([A-Z]+)0*/, "$1 ");
      const sp = rows.filter(r => /^SP/i.test(r.plan_identifier) && r.status !== "Retired");
      if (sp.length) {
        const lodged = sp.every(r => r.status === "Lodged");
        return { level: "warn", flag: true,
          text: T(lodged ? "是 strata（新的 strata plan 已提交，正在登记）" : "是 strata", lodged ? "Strata (a new strata plan has been lodged and is being registered)" : "Strata"),
          detail: "Strata plan " + sp.map(id).join(T("、", ", ")) + T("。买之前要看 strata 报告：每季度管理费和储备金、有没有特别征费、规章（宠物、装修、出租）、保险和维修纠纷。", ". Before buying, read the strata report: quarterly levies and reserve fund, any special levies, by-laws (pets, renovations, renting), insurance and repair disputes. ") +
                  T("Survey-strata（只分地、没有公共楼体）一般费用较低。", "Survey-strata (land only, no shared building) usually has lower fees.") };
      }
      const retired = rows.some(r => /^SP/i.test(r.plan_identifier));
      return { level: "ok", flag: false, text: T("不是 strata（独立产权）", "Not strata (freehold)"),
        detail: T("地块所在的规划图：", "Plan for this lot: ") + (rows.map(id).join(T("、", ", ")) || "—") + T("（D、DP、P 开头是普通地块）", " (plans starting with D, DP or P are ordinary lots)") + (retired ? T("。这里以前有过 strata，已经注销。", ". There used to be a strata plan here; it has been cancelled.") : T("。", ".")) };
    }
  },
  {
    id: "flood", region: "WA", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const g = siteGeom(site);
      const [a, b] = await Promise.all([
        slip(LY.floodway, { ...g, outFields: "ext_type" }),
        slip(LY.floodplain, { ...g, outFields: "ext_type,hyd_name" })
      ]);
      const items = [...a, ...b].map(r => {
        const t = r.ext_type || "";
        const m = t.match(/1 in (\d+)/);
        if (/floodway/i.test(t)) return { s: 3, t: T("百年一遇洪水的行洪道（洪水主要流经的地方，基本不能建房）", "the floodway of a 1-in-100-year flood (where floodwater mainly flows; building is generally not allowed)") };
        if (/channel/i.test(t)) return { s: 3, t: T("在河道范围内", "a river channel") };
        if (/fringe/i.test(t)) return { s: 2, t: T("百年一遇洪水的洪泛边缘（可以建房，但地板要高于洪水位）", "the flood fringe of a 1-in-100-year flood (building is allowed, but floors must be above flood level)") };
        if (/designated/i.test(t)) return { s: 2, t: T("规划用的洪水范围（百年一遇，已算上海平面上升）", "the designated flood area for planning (1-in-100-year, allowing for sea-level rise)") };
        if (m) { const n = +m[1]; return n <= 20 ? { s: 3, t: T(`${n} 年一遇的洪水就会淹到`, `the area a 1-in-${n}-year flood reaches`) } : n <= 100 ? { s: 2, t: T(`${n} 年一遇洪水的范围`, `the 1-in-${n}-year flood area`) } : { s: 1, t: T(`只有 ${n} 年一遇的极端洪水才会淹到`, `the area only an extreme 1-in-${n}-year flood reaches`) }; }
        if (/probable maximum/i.test(t)) return { s: 1, t: T("只在「可能最大洪水」时会淹（极少见）", "the area flooded only in a 'probable maximum flood' (very rare)") };
        return { s: 1, t: t };
      });
      const rivers = [...new Set(b.map(r => r.hyd_name).filter(Boolean))];
      const note = T("政府洪水图只覆盖做过洪水研究的河流（如天鹅河、坎宁河），不包括暴雨积水。", "Government flood maps only cover rivers that have had a flood study (such as the Swan and Canning), not stormwater flooding.");
      if (!items.length) return { level: "ok", flag: false, text: T("不在已测绘的洪水区", "Not in a mapped flood area"), detail: note };
      items.sort((p, q) => q.s - p.s);
      const worst = items[0];
      return { level: worst.s >= 3 ? "bad" : worst.s === 2 ? "warn" : "info", flag: worst.s >= 2,
        text: (site.ring ? T("地块（全部或部分）在", "All or part of the lot is in ") : T("这个位置在", "This spot is in ")) + worst.t,
        detail: T((rivers.length ? "河流：" + rivers.join(T("、", ", ")) + "。" : "") + "涉及：" + [...new Set(items.map(i => i.t))].join(T("；", "; ")) + "。", (rivers.length ? "Rivers: " + rivers.join(", ") + ". " : "") + "Covers: " + [...new Set(items.map(i => i.t))].join("; ") + ". ") + note };
    }
  },
  {
    id: "fire", region: "WA", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const rows = await slip(LY.bushfire, { ...siteGeom(site), outFields: "planningarea" });
      if (!rows.length) return { level: "ok", flag: false, text: T("不在山火易发区", "Not in a bushfire prone area"),
        detail: T("官方《山火易发区地图》（Map of Bush Fire Prone Areas）。", "The official Map of Bush Fire Prone Areas.") };
      const areas = [...new Set(rows.map(r => r.planningarea).filter(Boolean))].join(T("、", ", "));
      return { level: "warn", flag: true, text: site.ring ? T("在山火易发区（地块全部或部分）", "In a bushfire prone area (all or part of the lot)") : T("这个位置在山火易发区", "This spot is in a bushfire prone area"),
        detail: T("官方《山火易发区地图》（" + areas + "）。建房、扩建要做 BAL（山火攻击等级）评估，可能需要更贵的建材，房屋保险也可能更贵。", "The official Map of Bush Fire Prone Areas (" + areas + "). Building or extending needs a BAL (bushfire attack level) assessment and may need more expensive materials; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "WA", name: T("规划", "Planning"),
    async run(site, cand) {
      const [z, r, m] = await Promise.all([
        slip(LY.zone, atPoint(site.pt, { outFields: "zone,scheme_nam" })),
        slip(LY.rcode, atPoint(site.pt, { outFields: "rcode_no" })),
        slip(LY.region, atPoint(site.pt, { outFields: "descriptio,rs_class,reg_scheme" }))
      ]);
      const zone = z[0] && z[0].zone, code = r[0] && r[0].rcode_no, reg = m[0];
      const regName = reg ? (REGION_CN[reg.descriptio] || reg.descriptio) + (REGION_CN[reg.descriptio] ? "（" + reg.descriptio + "）" : "") : "";
      // 区域规划里的保留地（公园、道路、铁路等）：用途受严格限制，政府将来可能征用
      if (reg && /reserve/i.test(reg.rs_class || "")) {
        return { level: "bad", text: T("区域规划保留地：", "Region scheme reserve: ") + regName,
          detail: T(`这块地在 ${reg.reg_scheme || "区域规划"} 里被划为保留地，不是普通住宅用地：开发和改建受严格限制，政府将来可能征用。买之前一定要问清楚。`, `This land is reserved in the ${reg.reg_scheme || "region scheme"}; it is not ordinary residential land. Development and changes are tightly restricted and the government may acquire it in future. Be sure to ask about it before buying. `) +
                  (zone || code ? T("当地规划：", "Local planning: ") + [zone, code].filter(Boolean).join(" ") + T("。", ".") : "") };
      }
      if (!zone && !code) return { level: "info", text: reg ? T("区域规划：", "Region scheme: ") + regName : T("没有查到规划分区", "No zoning found") };
      const parts = [];
      if (zone) parts.push((ZONE_CN[zone] || zone) + (ZONE_CN[zone] ? "（" + zone + "）" : ""));
      if (code) parts.push(code);
      let detail = T((reg ? "区域规划（" + (reg.reg_scheme || "") + "）：" + regName + "。" : "") +
                   (z[0] && z[0].scheme_nam ? "当地规划方案：" + titleCase(z[0].scheme_nam) + "。" : ""),
                   (reg ? "Region scheme (" + (reg.reg_scheme || "") + "): " + regName + ". " : "") + (z[0] && z[0].scheme_nam ? "Local planning scheme: " + titleCase(z[0].scheme_nam) + ". " : ""));
      if (code) {
        const codes = code.split("/").map(c => (c.startsWith("R") ? c : "R" + c));
        const avg = codes.map(c => R_AVG[c]).filter(Boolean);
        if (/AC/.test(code)) detail += T("R-AC 是活动中心区的密度规定，具体要看当地规划。", "R-AC is the density code for activity centres; the details depend on local planning.");
        else if (avg.length) {
          detail += codes.map(c => R_AVG[c] ? T(`${c} 每户平均约 ${R_AVG[c]} m²`, `${c}: about ${R_AVG[c]} m² per home on average`) : c).join(T("；", "; ")) + T("。", ". ");
          const isStrata = cand && cand.checks && cand.checks.strata && cand.checks.strata.flag;
          if (site.area && !isStrata) {
            const n = Math.floor(site.area / Math.min(...avg));
            detail += n >= 2 ? T(`这块地约 ${site.area} m²，按平均面积粗算理论上最多约可分 ${n} 户（实际要看最小面积、地块形状和审批）。`, `This lot is about ${site.area} m²; a rough calculation from the average lot size gives up to about ${n} homes in theory (in practice it depends on the minimum lot size, lot shape and approval).`)
                             : T(`这块地约 ${site.area} m²，按这个密度不够再分。`, `This lot is about ${site.area} m², not enough to subdivide at this density.`);
          }
        }
      }
      return { level: "info", text: parts.join(" · "), detail };
    }
  },
  {
    id: "heritage", region: "WA", name: T("遗产", "Heritage"),
    async run(site) {
      const p = atPoint(site.pt, { outFields: "place_name" });
      const [a, b, c] = await Promise.all([slip(LY.stateRegister, p), slip(LY.heritageList, p), slip(LY.heritageArea, p)]);
      if (!a.length && !b.length && !c.length) return { level: "ok", text: T("不在遗产名录", "Not on a heritage list") };
      const names = [...a.map(r => r.place_name + T("（州遗产名录）", " (State Register)")), ...b.map(r => r.place_name + T("（本地遗产名单）", " (local heritage list)")), ...c.map(r => r.place_name + T("（遗产区）", " (heritage area)"))];
      return { level: "warn", text: T("在遗产名录：", "On a heritage list: ") + [...new Set(names)].join(T("、", ", ")),
        detail: T("拆除、改建、改外观通常要另外审批，翻新可能受限制。", "Demolition, alterations and changes to the outside usually need separate approval, and renovation may be restricted.") };
    }
  },
  {
    id: "contam", region: "WA", name: T("污染场地", "Contaminated sites"),
    async run(site) {
      const [on, near] = await Promise.all([
        slip(LY.contaminated, atPoint(site.pt, { outFields: "classification" })),
        slip(LY.contaminated, atPoint(site.pt, { outFields: "classification", distance: 200, units: "esriSRUnit_Meter" }))
      ]);
      const cn = c => CONTAM_CN[c] || c;
      if (on.length) return { level: "bad", text: T("这块地在污染场地登记中：", "This lot is on the contaminated sites register: ") + cn(on[0].classification),
        detail: T("西澳环境部（DWER）污染场地数据库。买前要查清楚治理情况和用途限制。", "From the contaminated sites database of WA's Department of Water and Environmental Regulation (DWER). Before buying, find out about the clean-up and any limits on use.") };
      if (near.length) return { level: "info", text: T(`附近 200 米内有 ${near.length} 处登记的污染场地`, `${near.length} registered contaminated site${near.length > 1 ? "s" : ""} within 200 m`),
        detail: T("类别：", "Categories: ") + [...new Set(near.map(r => cn(r.classification)))].join(T("、", ", ")) + T("。多数是已治理的旧加油站、工厂等。", ". Most are old service stations, factories and similar sites that have been cleaned up.") };
      return { level: "ok", text: T("附近没有登记的污染场地", "No registered contaminated sites nearby") };
    }
  },
  {
    id: "noise", region: "WA", name: T("交通噪音", "Transport noise"),
    async run(site) {
      const rows = await slip(LY.noise, { ...siteGeom(site), outFields: "feature_type" });
      if (!rows.length) return { level: "ok", text: T("不在交通噪音评估范围", "Not in a transport noise assessment area") };
      const kinds = [...new Set(rows.map(r => NOISE_CN[r.feature_type] || r.feature_type))].join(T("、", ", "));
      return { level: "warn", text: T("靠近", "Near: ") + kinds,
        detail: T("在州规划政策 SPP 5.4 的噪音评估范围内：平时可能较吵，新建、扩建可能要做隔音。", "Within the noise assessment area of State Planning Policy 5.4: it may be noisy day to day, and new buildings or extensions may need noise insulation.") };
    }
  },
  {
    id: "airport", region: "WA", name: T("机场噪音", "Aircraft noise"),
    async run(site) {
      const p = atPoint(site.pt, { outFields: "feature_name,label" });
      const [a, b] = await Promise.all([slip(LY.perthAirport, p), slip(LY.jandakot, p)]);
      const z = [...a.map(r => T("珀斯机场 ANEF ", "Perth Airport ANEF ") + (r.feature_name || r.label)), ...b.map(r => T("Jandakot 机场 ", "Jandakot Airport ") + (r.feature_name || r.label))];
      if (!z.length) return { level: "ok", text: T("不在机场噪音区", "Not in an aircraft noise area") };
      return { level: "warn", text: z.join(T("、", ", ")), detail: T("飞机噪音预测区（ANEF）。数字越大越吵；新建住宅可能要求隔音。", "Aircraft noise forecast area (ANEF). Higher numbers are noisier; new homes may need noise insulation.") };
    }
  },
  {
    id: "river", region: "WA", name: T("河流管控区", "River control area"),
    async run(site) {
      const rows = await slip(LY.river, atPoint(site.pt, { outFields: "sca_id" }));
      if (!rows.length) return { level: "ok", text: T("不在天鹅河 / 坎宁河管控区", "Not in the Swan / Canning rivers control area") };
      return { level: "info", text: T("在天鹅河 / 坎宁河开发管控区", "In the Swan / Canning rivers development control area"),
        detail: T("靠河的地块，建房和改建要经过河流管理部门（DBCA）审批。", "A riverside lot: building and changes need approval from the river management agency (DBCA).") };
    }
  },
  {
    id: "acid", region: "WA", name: T("酸性土", "Acid soils"),
    async run(site) {
      const rows = await slip(LY.acidSoil, atPoint(site.pt, { outFields: "risk_category" }));
      if (!rows.length) return { level: "ok", text: T("没有酸性硫酸盐土风险记录", "No acid sulfate soil risk recorded") };
      const cat = rows[0].risk_category || "";
      const cn = /high/i.test(cat) ? T("高到中等风险", "high to moderate risk") : /moderate to low/i.test(cat) ? T("中等到低风险", "moderate to low risk") : cat;
      return { level: "info", text: T("酸性硫酸盐土：", "Acid sulfate soils: ") + cn,
        detail: T("主要影响挖地基、泳池、地下排水等工程，可能需要额外处理；不影响日常居住。", "It mainly affects digging for foundations, pools and underground drainage, which may need extra treatment; it doesn't affect day-to-day living.") };
    }
  },
  // ---------- 新州（NSW） ----------
  {
    id: "strata", region: "NSW", name: "Strata", main: true,
    async run(site) {
      if (!site.ring) return { level: "info", text: T("这里没有地块，无法判断", "No lot here, so this can't be checked") };
      const [lots, hub] = await Promise.all([
        arcQuery(LYN.lot, atPoint(site.pt, { outFields: "planlabel,lotnumber" })),
        arcQuery(LYN.strataHub, atPoint(site.pt, { outFields: "planlabel,lottotal" }))
      ]);
      const sp = [...new Set([...lots, ...hub].map(r => r.planlabel).filter(x => /^SP/i.test(x || "")))];
      if (sp.length) {
        const n = hub.map(r => r.lottotal).find(Boolean);
        return { level: "warn", flag: true, text: T(`是 strata（${sp.join(T("、", ", "))}${n ? `，共 ${n} 个单位` : ""}）`, `Strata (${sp.join(", ")}${n ? `, ${n} units` : ""})`),
          detail: T("买之前要看 strata 报告：每季度管理费（admin fund）和储备金（capital works / sinking fund）、有没有特别征费、规章（宠物、装修、出租）、" +
                  "保险和建筑缺陷纠纷。新州 2–3 个单位的小 strata 常常没有正式管理公司，要问清楚谁在管。",
                  "Before buying, read the strata report: quarterly levies (admin fund) and the capital works / sinking fund, any special levies, by-laws (pets, renovations, renting), " +
                  "insurance and building defect disputes. Small NSW strata schemes of 2–3 units often have no managing agent, so ask who looks after it.") };
      }
      return { level: "ok", flag: false, text: T("不是 strata（独立产权）", "Not strata (freehold)"),
        detail: T("地块：", "Lots: ") + (lots.map(r => `Lot ${r.lotnumber || "?"} ${r.planlabel}`).join(T("、", ", ")) || "—") +
                T("（DP 开头是普通地块；如果是 community title 社区产权，也会有管理费，要看合同）。", " (DP plans are ordinary lots; a community title scheme also has levies, so check the contract).") };
    }
  },
  {
    id: "flood", region: "NSW", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const rows = await arcQuery(LYN.flood, { ...siteGeom(site), where: NSW_FLOOD_WHERE, outFields: "LAY_CLASS,EPI_NAME" });
      const note = T("新州政府公开的洪水图只包括少数市政府（例如 Hornsby、Wollongong 和西悉尼的规划区），悉尼大部分地区不在里面，也不包括暴雨积水。" +
                   "合同里的 10.7 规划证书会写这块地有没有洪水限制，买前一定要看。",
                   "The NSW Government's public flood map only covers a few councils (for example Hornsby, Wollongong and some Western Sydney planning areas); most of Sydney is not on it, and it doesn't include stormwater flooding. " +
                   "The 10.7 planning certificate in the contract says whether this lot has flood-related controls, so be sure to read it before buying.");
      // 公开的洪水图覆盖很少，查不到不等于没有洪水风险，所以不打绿勾
      if (!rows.length) return { level: "info", flag: false, text: T("公开的洪水图里没有（这张图只覆盖少数市政府）", "Not on the public flood map (it only covers a few councils)"), detail: note };
      const kinds = [...new Set(rows.map(r => r.LAY_CLASS).filter(Boolean))].join(T("、", ", "));
      const plans = [...new Set(rows.map(r => r.EPI_NAME).filter(Boolean))].join(T("、", ", "));
      return { level: "warn", flag: true, text: (site.ring ? T("地块（全部或部分）在", "All or part of the lot is in ") : T("这个位置在", "This spot is in ")) + T("洪水规划区", "a flood planning area") + (kinds ? T(`（${kinds}）`, ` (${kinds})`) : ""),
        detail: T(`来自 ${plans || "规划"}。建房、改建要满足最低地板高度等要求，保险可能更贵。`, `From ${plans || "the planning scheme"}. Building and alterations must meet minimum floor levels and other requirements; insurance may cost more. `) + note };
    }
  },
  {
    id: "fire", region: "NSW", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const rows = await arcQuery(LYN.bushfire, { ...siteGeom(site), outFields: "d_Category" });
      if (!rows.length) return { level: "ok", flag: false, text: T("不在山火易发区", "Not in a bushfire prone area"), detail: T("新州山火易发区地图（Bush Fire Prone Land）。", "The NSW Bush Fire Prone Land map.") };
      const cn = c => /category 1/i.test(c) ? T("植被 1 类（风险最高）", "vegetation category 1 (highest risk)") : /category 2/i.test(c) ? T("植被 2 类", "vegetation category 2") : /category 3/i.test(c) ? T("植被 3 类（草地）", "vegetation category 3 (grassland)") : /buffer/i.test(c) ? T("缓冲区", "buffer") : c;
      const kinds = [...new Set(rows.map(r => cn(r.d_Category || "")).filter(Boolean))].join(T("、", ", "));
      return { level: "warn", flag: true, text: (site.ring ? T("在山火易发区（地块全部或部分）", "In a bushfire prone area (all or part of the lot)") : T("这个位置在山火易发区", "This spot is in a bushfire prone area")) + (kinds ? T("：", ": ") + kinds : ""),
        detail: T("建房、扩建要做 BAL（山火攻击等级）评估，可能需要更贵的建材，房屋保险也可能更贵。", "Building or extending needs a BAL (bushfire attack level) assessment and may need more expensive materials; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "NSW", name: T("规划", "Planning"),
    async run(site, cand) {
      const p = extra => atPoint(site.pt, extra);
      const [z, ls, h, res] = await Promise.all([
        arcQuery(LYN.zone, p({ outFields: "SYM_CODE,LAY_CLASS,EPI_NAME" })),
        arcQuery(LYN.lotSize, p({ outFields: "LOT_SIZE,UNITS" })),
        arcQuery(LYN.height, p({ outFields: "MAX_B_H" })),
        arcQuery(LYN.reservation, p({ outFields: "LAY_CLASS,AUTHORITY" }))
      ]);
      if (res.length) {
        return { level: "bad", text: T("规划保留地：", "Land reserved for public purposes: ") + [...new Set(res.map(r => r.LAY_CLASS).filter(Boolean))].join(T("、", ", ")),
          detail: T(`这块地在当地规划（LEP）里被划为将来要征用的土地（收购方：${[...new Set(res.map(r => r.AUTHORITY).filter(Boolean))].join(T("、", ", ")) || "政府"}），` +
                  "开发和改建受限制。买之前一定要问清楚。",
                  `The local plan (LEP) reserves this land for future acquisition (by ${[...new Set(res.map(r => r.AUTHORITY).filter(Boolean))].join(", ") || "the government"}); ` +
                  "development and changes are restricted. Be sure to ask about it before buying.") };
      }
      // 最小地块面积：乡村地区的单位是公顷（ha），统一换成平方米
      const lotRaw = ls[0] && ls[0].LOT_SIZE, lotHa = ls[0] && /ha/i.test(ls[0].UNITS || "");
      const zone = z[0], lot = lotRaw ? (lotHa ? lotRaw * 10000 : lotRaw) : null, ht = h[0] && h[0].MAX_B_H;
      if (!zone) return { level: "info", text: T("没有查到规划分区", "No zoning found") };
      const code = zone.SYM_CODE || "", cn = NSW_ZONE_CN[code];
      const parts = [cn ? T(`${cn}（${code}）`, `${cn} (${code})`) : `${zone.LAY_CLASS || code}`];
      if (lot) parts.push(lotHa ? T(`最小地块 ${lotRaw} 公顷`, `minimum lot ${lotRaw} ha`) : T(`最小地块 ${Math.round(lot)} m²`, `minimum lot ${Math.round(lot)} m²`));
      if (ht) parts.push(T(`限高 ${ht} 米`, `height limit ${ht} m`));
      let detail = T((zone.EPI_NAME ? "当地规划：" + zone.EPI_NAME + "。" : "") + (zone.LAY_CLASS ? "分区：" + zone.LAY_CLASS + "。" : ""), (zone.EPI_NAME ? "Local plan: " + zone.EPI_NAME + ". " : "") + (zone.LAY_CLASS ? "Zone: " + zone.LAY_CLASS + ". " : ""));
      const isStrata = cand && cand.checks && cand.checks.strata && cand.checks.strata.flag;
      if (lot && site.area && !isStrata) {
        const n = Math.floor(site.area / lot);
        detail += n >= 2 ? T(`这块地约 ${site.area} m²，是最小地块面积的 ${n} 倍，理论上可能可以分割（还要看临街宽度、形状和审批）。`, `This lot is about ${site.area} m², ${n} times the minimum lot size, so in theory it might be subdivided (it also depends on frontage, shape and approval).`)
                         : T(`这块地约 ${site.area} m²，按最小地块面积不够再分。`, `This lot is about ${site.area} m², not enough to subdivide under the minimum lot size.`);
      }
      if (/^R2$/.test(code)) detail += T("R2 区一般可以申请建双拼（dual occupancy），具体看当地规划。", " R2 zones usually allow you to apply for a dual occupancy; check the local plan for details.");
      return { level: "info", text: parts.join(" · "), detail };
    }
  },
  {
    id: "heritage", region: "NSW", name: T("遗产", "Heritage"),
    async run(site) {
      const [a, b] = await Promise.all([
        arcQuery(LYN.heritage, atPoint(site.pt, { outFields: "LAY_CLASS,H_NAME,SIG" })),
        arcQuery(LYN.shr, atPoint(site.pt, { outFields: "*" }))
      ]);
      if (!a.length && !b.length) return { level: "ok", text: T("不在遗产名录", "Not on a heritage list") };
      const names = [...a.map(r => T(`${r.H_NAME || "遗产"}（${/conservation/i.test(r.LAY_CLASS || "") ? "遗产保护区" : "遗产项目"}，${r.SIG === "State" ? "州级" : "本地"}）`,
                       `${r.H_NAME || "Heritage"} (${/conservation/i.test(r.LAY_CLASS || "") ? "conservation area" : "heritage item"}, ${r.SIG === "State" ? "state" : "local"})`)),
                     ...(b.length ? [T("州遗产名录范围", "State Heritage Register curtilage")] : [])];
      return { level: "warn", text: T("在遗产名录：", "On a heritage list: ") + [...new Set(names)].join(T("、", ", ")),
        detail: T("拆除、改建、改外观通常要另外审批，翻新可能受限制。遗产保护区（conservation area）里的普通房子也会受影响。", "Demolition, alterations and changes to the outside usually need separate approval, and renovation may be restricted. Ordinary houses in a conservation area are affected too.") };
    }
  },
  {
    id: "mine", region: "NSW", name: T("矿区沉降", "Mine subsidence"),
    async run(site) {
      const rows = await arcQuery(LYN.mine, atPoint(site.pt, { outFields: "districtname" }));
      if (!rows.length) return { level: "ok", text: T("不在矿区沉降区", "Not in a mine subsidence district") };
      return { level: "warn", text: T("在矿区沉降区（", "In a mine subsidence district (") + titleCase(rows[0].districtname || "") + T("）", ")"),
        detail: T("地下可能有旧矿道。在这里建房、改建、分地要先经 Subsidence Advisory NSW 批准，可能有建筑要求。", "There may be old mine workings underground. Building, alterations and subdivision here need approval from Subsidence Advisory NSW first, and there may be building requirements.") };
    }
  },
  {
    id: "landslide", region: "NSW", name: T("滑坡", "Landslide"),
    async run(site) {
      const rows = await arcQuery(LYN.landslide, { ...siteGeom(site), outFields: "LAY_CLASS" });
      if (!rows.length) return { level: "ok", text: T("不在滑坡风险区", "Not in a landslide risk area") };
      return { level: "warn", text: T("在滑坡风险区（当地规划）", "In a landslide risk area (local plan)"), detail: T("建房、挖方前通常要做岩土（geotechnical）评估。", "A geotechnical assessment is usually needed before building or excavating.") };
    }
  },
  {
    id: "acid", region: "NSW", name: T("酸性土", "Acid soils"),
    async run(site) {
      const rows = await arcQuery(LYN.acid, atPoint(site.pt, { outFields: "LAY_CLASS" }));
      if (!rows.length) return { level: "ok", text: T("没有酸性硫酸盐土记录", "No acid sulfate soils recorded") };
      const cls = rows[0].LAY_CLASS || "";
      return { level: "info", text: T("酸性硫酸盐土：", "Acid sulfate soils: ") + cls + T("（1 类最严格，5 类最宽松）", " (class 1 is the strictest, class 5 the least)"),
        detail: T("主要影响挖地基、泳池、地下排水等工程，可能需要额外处理；不影响日常居住。", "It mainly affects digging for foundations, pools and underground drainage, which may need extra treatment; it doesn't affect day-to-day living.") };
    }
  },
  // ---------- 维州（VIC）。很多检查都看同一份"规划覆盖区"，每个地址只查一次（vicOverlays） ----------
  {
    id: "strata", region: "VIC", name: "Owners Corp", main: true,
    async run(site) {
      if (!site.ring) return { level: "info", text: T("这里没有地块，无法判断", "No lot here, so this can't be checked") };
      const parcels = await arcQuery(LYV.parcel, atPoint(site.pt, { outFields: "parcel_plan_number,parcel_lot_number,parcel_status" }));
      const live = parcels.filter(p => p.parcel_status !== "H" && p.parcel_plan_number);
      // 有公共部分（common property，lot 写成 CM1、CP 等）的 plan = 有 owners corporation；旧的 strata plan 是 SP / RP 开头
      const ocPlans = [...new Set(live.filter(p => /^C(M|P)/i.test(p.parcel_lot_number || "") || /^(SP|RP)\d/i.test(p.parcel_plan_number))
                                    .map(p => p.parcel_plan_number))];
      if (ocPlans.length) {
        const units = live.filter(p => ocPlans.includes(p.parcel_plan_number) && !/^C(M|P)/i.test(p.parcel_lot_number || "")).length;
        return { level: "warn", flag: true, text: T(`有 owners corporation（${ocPlans.join(T("、", ", "))}${units > 1 ? `，共 ${units} 个单位` : ""}）`, `Owners corporation (${ocPlans.join(", ")}${units > 1 ? `, ${units} units` : ""})`),
          detail: T("买之前要看 owners corporation 证书（Section 32 里有）：每年管理费、维修基金、有没有特别征费或正在打的官司、规章（宠物、装修、出租）和保险。" +
                  "只有 2–3 户的小 owners corporation 常常没有管理公司，要问清楚谁在管、费用怎么分。",
                  "Before buying, read the owners corporation certificate (in the Section 32): annual fees, maintenance fund, any special levies or current legal action, rules (pets, renovations, renting) and insurance. " +
                  "Small owners corporations of 2–3 homes often have no manager, so ask who looks after it and how costs are shared.") };
      }
      return { level: "ok", flag: false, text: T("没有 owners corporation（独立产权）", "No owners corporation (freehold)"),
        detail: T("地块：", "Lots: ") + ([...new Set(live.map(p => `Lot ${p.parcel_lot_number || "?"} ${p.parcel_plan_number}`))].join(T("、", ", ")) || "—") +
                T("（PS / LP 开头是普通分割地块）。", " (PS / LP plans are ordinary subdivision lots).") };
    }
  },
  {
    id: "flood", region: "VIC", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const ov = (await vicOverlays(site)).filter(r => VIC_FLOOD_CODES.includes(ovCode(r)));
      const note = T("洪水覆盖区由市政府和水务局（墨尔本是 Melbourne Water）根据洪水研究放进规划，只包括做过研究的地方；Section 32 里会列出这块地的覆盖区。", "Flood overlays are added to the planning scheme by councils and water authorities (Melbourne Water in Melbourne) based on flood studies, so they only cover places that have been studied; the Section 32 lists this lot's overlays.");
      if (!ov.length) return { level: "ok", flag: false, text: T("不在洪水覆盖区（LSIO、SBO、FO）", "Not in a flood overlay (LSIO, SBO, FO)"), detail: note };
      const codes = [...new Set(ov.map(ovCode))];
      const worst = codes.some(c => c === "FO" || c === "RFO") ? "bad" : "warn";
      const kinds = codes.map(c => VIC_OVERLAY_CN[c] || c).join(T("、", ", "));
      return { level: worst, flag: true, text: (site.ring ? T("地块（全部或部分）在", "All or part of the lot is in ") : T("这个位置在", "This spot is in ")) + kinds,
        detail: T((worst === "bad" ? "行洪区是洪水主要流经的地方，建房和改建限制很严。" : "建房、扩建要先经水务局同意，通常要求地板高于百年一遇洪水位；保险可能更贵。") +
                "覆盖区：" + [...new Set(ov.map(r => r.zone_code))].join(T("、", ", ")) + "。",
                (worst === "bad" ? "A floodway is where floodwater mainly flows; building and alterations are tightly restricted. " : "Building or extending needs the water authority's consent first, usually with floors above the 1-in-100-year flood level; insurance may cost more. ") +
                "Overlays: " + [...new Set(ov.map(r => r.zone_code))].join(", ") + ". ") + note };
    }
  },
  {
    id: "fire", region: "VIC", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const [bpa, ov] = await Promise.all([arcQuery(LYV.bpa, { ...siteGeom(site), outFields: "lga_name" }), vicOverlays(site)]);
      const bmo = ov.filter(r => ["BMO", "WMO"].includes(ovCode(r)));
      if (!bpa.length && !bmo.length) return { level: "ok", flag: false, text: T("不在山火易发区", "Not in a bushfire prone area"), detail: T("维州山火易发区（Bushfire Prone Area）和山火管理覆盖区（BMO）。", "Victoria's Bushfire Prone Area and Bushfire Management Overlay (BMO).") };
      if (bmo.length) return { level: "bad", flag: true, text: (site.ring ? T("地块（全部或部分）在", "All or part of the lot is in ") : T("这个位置在", "This spot is in ")) + T("山火管理覆盖区（BMO）", "the Bushfire Management Overlay (BMO)"),
        detail: T("BMO 是山火风险最高的地方：建房、扩建要做山火评估和防火空地（defendable space），建材要求高，有时还要水箱；保险会更贵。", "The BMO covers the highest bushfire risk: building or extending needs a bushfire assessment and defendable space, higher building standards and sometimes a water tank; insurance will cost more.") };
      return { level: "warn", flag: true, text: site.ring ? T("在山火易发区（地块全部或部分）", "In a bushfire prone area (all or part of the lot)") : T("这个位置在山火易发区", "This spot is in a bushfire prone area"),
        detail: T("维州山火易发区（Bushfire Prone Area）。新建、扩建要做 BAL（山火攻击等级）评估，可能需要更贵的建材，房屋保险也可能更贵。", "Victoria's Bushfire Prone Area. New buildings and extensions need a BAL (bushfire attack level) assessment and may need more expensive materials; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "VIC", name: T("规划", "Planning"),
    async run(site) {
      const [z, ov] = await Promise.all([arcQuery(LYV.zone, atPoint(site.pt, { outFields: "zone_code,zone_description,lga" })), vicOverlays(site)]);
      const pao = ov.filter(r => ovCode(r) === "PAO");
      const others = [...new Set(ov.map(ovCode).filter(c => VIC_PLAN_NOTE[c]))];
      if (pao.length) return { level: "bad", text: T("公共征地覆盖区（", "Public Acquisition Overlay (") + [...new Set(pao.map(r => r.zone_code))].join(T("、", ", ")) + T("）", ")"),
        detail: T("这块地在规划里被划为政府将来可能征用的土地（Public Acquisition Overlay），例如修路、铁路、学校。开发和改建受限制，买之前一定要问清楚。", "The planning scheme marks this land for possible future acquisition by the government (Public Acquisition Overlay), for example for a road, railway or school. Development and changes are restricted; be sure to ask about it before buying.") };
      const zone = z[0];
      if (!zone) return { level: "info", text: T("没有查到规划分区", "No zoning found") };
      const prefix = (zone.zone_code || "").match(/^[A-Z]+\d?Z|^[A-Z]+/)?.[0] || "";
      const key = Object.keys(VIC_ZONE_CN).filter(k => (zone.zone_code || "").startsWith(k)).sort((a, b) => b.length - a.length)[0];
      const cn = key && VIC_ZONE_CN[key];
      let detail = T((zone.lga ? "当地规划：" + titleCase(zone.lga) + " Planning Scheme。" : "") + "分区：" + titleCase(zone.zone_description || prefix) + "。", (zone.lga ? "Local planning: " + titleCase(zone.lga) + " Planning Scheme. " : "") + "Zone: " + titleCase(zone.zone_description || prefix) + ". ");
      if (key && VIC_ZONE_NOTE[key]) detail += VIC_ZONE_NOTE[key];
      if (others.length) detail += T("\n其他覆盖区：", "\nOther overlays: ") + others.map(c => VIC_PLAN_NOTE[c]).join(T("；", "; ")) + T("。", ".");
      return { level: "info", text: (cn ? T(`${cn}（${zone.zone_code}）`, `${cn} (${zone.zone_code})`) : zone.zone_code) + (others.length ? " · " + others.join(" ") : ""), detail };
    }
  },
  {
    id: "heritage", region: "VIC", name: T("遗产", "Heritage"),
    async run(site) {
      const [ov, vhr] = await Promise.all([vicOverlays(site), vicWfs("heritage_register", vicPointCql(site.pt), "site_name,vhr_num")]);
      const ho = [...new Set(ov.filter(r => ovCode(r) === "HO").map(r => r.zone_code))];
      if (!ho.length && !vhr.length) return { level: "ok", text: T("不在遗产名录", "Not on a heritage list") };
      const names = [...vhr.map(r => T(`${titleCase(r.site_name || "")}（维州遗产名录 ${r.vhr_num || ""}）`, `${titleCase(r.site_name || "")} (Victorian Heritage Register ${r.vhr_num || ""})`)), ...ho.map(c => T(`遗产覆盖区 ${c}`, `Heritage Overlay ${c}`))];
      return { level: "warn", text: T("在遗产名录：", "On a heritage list: ") + [...new Set(names)].join(T("、", ", ")),
        detail: T("拆除、改建、改外观、甚至换围栏通常都要另外申请规划许可，翻新可能受限制。遗产覆盖区（HO）里的普通房子也会受影响。", "Demolition, alterations, changes to the outside and even a new fence usually need a separate planning permit, and renovation may be restricted. Ordinary houses in a Heritage Overlay (HO) are affected too.") };
    }
  },
  {
    id: "contam", region: "VIC", name: T("污染场地", "Contaminated sites"),
    async run(site) {
      const [ov, on, near] = await Promise.all([vicOverlays(site), vicWfs("enviro_audit_polygon", vicPointCql(site.pt), "address,audit_category,date_completed"),
        vicWfs("enviro_audit_polygon", vicBoxCql(site.pt, 200), "address")]);
      const eao = [...new Set(ov.map(ovCode).filter(c => c === "EAO" || c === "PCLO"))];
      if (eao.length) return { level: "bad", text: eao.map(c => VIC_OVERLAY_CN[c]).join(T("、", ", ")),
        detail: T("这块地以前可能是工业、加油站等用地，可能有污染。改成住宅等用途前要做环境审计（或初步风险筛查），费用可能很高。买前要问清楚有没有做过审计、结论是什么。", "This land may once have been used for industry, a service station or similar, and may be contaminated. Before it can be used for housing and other sensitive uses it needs an environmental audit (or a preliminary risk screen), which can be expensive. Before buying, ask whether an audit has been done and what it found.") };
      if (on.length) {
        const a = on[0], yr = String(a.date_completed || "").slice(0, 4);
        return { level: "info", text: T(`这块地做过 EPA 环境审计${yr ? `（${yr} 年）` : ""}`, `This land has had an EPA environmental audit${yr ? ` (${yr})` : ""}`),
          detail: T(`${a.audit_category || ""}。审计报告可以在 EPA Victoria 网站查到，看结论里有没有用途限制。`, `${a.audit_category || ""}. The audit report is on the EPA Victoria website; check its conclusions for any limits on use.`) };
      }
      if (near.length) return { level: "info", text: T(`附近约 200 米内有 ${near.length} 处做过 EPA 环境审计的地块`, `${near.length} site${near.length > 1 ? "s" : ""} within about 200 m have had an EPA environmental audit`), detail: T("多数是以前的工厂、加油站等，已做过审计。", "Most are former factories, service stations and similar sites that have been audited.") };
      return { level: "ok", text: T("没有污染相关的覆盖区或环境审计记录", "No contamination-related overlays or environmental audits recorded") };
    }
  },
  {
    id: "landslide", region: "VIC", name: T("侵蚀滑坡", "Erosion and landslide"),
    async run(site) {
      const ov = (await vicOverlays(site)).filter(r => ovCode(r) === "EMO");
      if (!ov.length) return { level: "ok", text: T("不在侵蚀管理覆盖区", "Not in an Erosion Management Overlay") };
      return { level: "warn", text: T("在侵蚀管理覆盖区（EMO，可能有滑坡风险）", "In an Erosion Management Overlay (EMO; possible landslide risk)"), detail: T("建房、挖方前通常要做岩土（geotechnical）评估。", "A geotechnical assessment is usually needed before building or excavating.") };
    }
  },
  {
    id: "airport", region: "VIC", name: T("机场噪音", "Aircraft noise"),
    async run(site) {
      const ov = (await vicOverlays(site)).filter(r => ["AEO", "MAEO"].includes(ovCode(r)));
      if (!ov.length) return { level: "ok", text: T("不在机场噪音覆盖区", "Not in an airport noise overlay") };
      return { level: "warn", text: [...new Set(ov.map(r => VIC_OVERLAY_CN[ovCode(r)] + T("（", " (") + r.zone_code + T("）", ")")))].join(T("、", ", ")),
        detail: T("在机场附近的飞机噪音区：平时可能较吵，新建住宅可能要求隔音，有的地方不能再分割加建。", "In an aircraft noise area near an airport: it may be noisy day to day, new homes may need noise insulation, and some areas can't be further subdivided or developed.") };
    }
  },
  {
    id: "acid", region: "VIC", name: T("酸性土", "Acid soils"),
    async run(site) {
      const rows = await vicWfs("coastal_acid_sulphate_soils", vicPointCql(site.pt), "prospectiv");
      if (!rows.length) return { level: "ok", text: T("没有沿海酸性硫酸盐土记录", "No coastal acid sulfate soils recorded") };
      return { level: "info", text: T("沿海酸性硫酸盐土：", "Coastal acid sulfate soils: ") + (rows[0].prospectiv || T("有记录", "recorded")),
        detail: T("主要影响挖地基、泳池、地下排水等工程，可能需要额外处理；不影响日常居住。", "It mainly affects digging for foundations, pools and underground drainage, which may need extra treatment; it doesn't affect day-to-day living.") };
    }
  },
  // ---------- 昆州（QLD）。布里斯班市内另外查市政府的图层（qldZone 查到分区 = 在布里斯班） ----------
  {
    id: "strata", region: "QLD", name: "Body Corp", main: true,
    async run(site) {
      if (!site.ring) return { level: "info", text: T("这里没有地块，无法判断", "No lot here, so this can't be checked") };
      const parcels = await arcQuery(LYQ.parcel, atPoint(site.pt, { outFields: "lot,plan,lotplan,cover_typ" }));
      // community titles scheme：整块地在地籍图上是 lot 0（单位是一层层的 lot，不在平面图上）；旧的 BUP / GTP plan 也是
      const scheme = parcels.find(p => /^0+$/.test(p.lot || "") && p.plan) || parcels.find(p => /^(BUP|GTP)/i.test(p.plan || ""));
      if (scheme) {
        const n = await arcCount(LYQ.address, `plan='${sq(scheme.plan)}' AND unit_number IS NOT NULL`).catch(() => 0);
        return { level: "warn", flag: true, text: T(`是 community titles scheme（${scheme.plan}${n > 1 ? `，约 ${n} 个单位` : ""}）`, `Community titles scheme (${scheme.plan}${n > 1 ? `, about ${n} units` : ""})`),
          detail: T("有 body corporate：买之前要看 body corporate 披露和记录：每年管理费（admin fund）和维修基金（sinking fund）、有没有特别征费、" +
                  "规章（by-laws：宠物、装修、出租）、保险和建筑缺陷纠纷。小的 scheme 常常没有管理公司，要问清楚谁在管。",
                  "It has a body corporate: before buying, read the body corporate disclosure and records: annual levies (admin fund) and sinking fund, any special levies, " +
                  "by-laws (pets, renovations, renting), insurance and building defect disputes. Small schemes often have no manager, so ask who looks after it.") };
      }
      const lots = [...new Set(parcels.filter(p => p.cover_typ === "Base").map(p => `Lot ${p.lot} ${p.plan}`))];
      return { level: "ok", flag: false, text: T("不是 community titles scheme（独立产权）", "Not a community titles scheme (freehold)"),
        detail: T("地块：", "Lots: ") + (lots.join(T("、", ", ")) || "—") + T("（RP、SP 开头是普通地块；SP 上也可能是 scheme，以产权证明为准）。", " (RP and SP plans are ordinary lots, though an SP can hold a scheme; the title is what counts).") };
    }
  },
  {
    id: "flood", region: "QLD", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const g = siteGeom(site), q = (url, fields) => arcQuery(url, { ...g, outFields: fields });
      const [bne, river, creek, over, risk, f74, f11, f22, qfao] = await Promise.all([qldInBrisbane(site),
        q(LYB.riverFpa, "OVL2_DESC"), q(LYB.creekFpa, "OVL2_DESC"), q(LYB.overland, "OVL2_DESC"), q(LYB.floodRisk, "FLOOD_RISK,FLOOD_TYPE"),
        q(LYB.flood1974, "FLOOD_EVENT"), q(LYB.flood2011, "FLOOD_EVENT"), q(LYB.flood2022, "FLOOD_EVENT"), q(LYQ.qfao, "sub_name")]);
      const where = site.ring ? "地块（全部或部分）" : "这个位置";
      if (bne) {   // 布里斯班：市政府的洪水图很详细
        const fpa = [...new Set([...river, ...creek, ...over].map(r => r.OVL2_DESC).filter(Boolean))];
        const hist = [f74.length && "1974", f11.length && "2011", f22.length && "2022"].filter(Boolean);
        const worst = risk.map(r => QLD_RISK[r.FLOOD_RISK]).filter(Boolean).sort((a, b) => b.s - a.s)[0];
        const fpaNo = Math.min(...fpa.map(t => +((t.match(/area (\d)/) || [])[1] || 9)));
        const level = worst ? (worst.s >= 4 ? "bad" : worst.s === 3 ? "warn" : "info") : fpa.length ? (fpaNo <= 3 || fpa.some(t => /overland/i.test(t)) ? "warn" : "info") : "ok";
        const note = T("布里斯班市政府的洪水资料（City Plan 2014 洪水覆盖区和 Flood Awareness 地图）。可以在 Brisbane FloodWise Property Report 查这块地的详细洪水位。", "Brisbane City Council flood information (City Plan 2014 flood overlays and Flood Awareness mapping). The Brisbane FloodWise Property Report gives detailed flood levels for this lot.");
        if (level === "ok" && !hist.length) return { level: "ok", flag: false, text: T("不在布里斯班的洪水区", "Not in a Brisbane flood area"), detail: note };
        return { level, flag: level === "bad" || level === "warn",
          text: T(worst ? `${where}洪水风险：${worst.t}` : fpa.length ? `${where}在洪水规划区` : `${where}以前被洪水淹过`, worst ? `Flood risk for ${site.ring ? "the lot" : "this spot"}: ${worst.t}` : fpa.length ? `${site.ring ? "All or part of the lot is" : "This spot is"} in a flood planning area` : `${site.ring ? "The lot" : "This spot"} has flooded before`),
          detail: (GEP.en
                  ? (fpa.length ? "Flood planning areas: " + fpa.join(", ") + " (lower numbers flood more often; 1 is the most serious). " : "") +
                    (hist.length ? `The ${hist.join(", ")} flood${hist.length > 1 ? "s" : ""} reached here. ` : "") +
                    "Building or extending must meet minimum floor levels, and insurance may be very expensive, so get an insurance quote before buying. "
                  : (fpa.length ? "洪水规划区：" + fpa.map(t => t.replace("Brisbane River flood planning area", "布里斯班河洪水规划区")
                    .replace("Creek/waterway flood planning area", "溪流洪水规划区").replace("Overland flow flood planning area", "地表径流洪水区")).join(T("、", ", ")) +
                    "（数字越小越常被淹，1 最严重）。" : "") +
                  (hist.length ? `${hist.join(T("、", ", "))} 年的洪水淹到过这里。` : "") +
                  "建房、扩建要满足最低地板高度，保险可能很贵，买前一定要问保险报价。") + note };
      }
      if (qfao.length) return { level: "warn", flag: true, text: T(`${where}在州政府的洪泛区评估范围（粗略）`, `${site.ring ? "All or part of the lot is" : "This spot is"} in the state's floodplain assessment area (rough)`),
        detail: T(`州政府给没有详细洪水研究的地区画的粗略洪泛范围（Floodplain Assessment Overlay，${[...new Set(qfao.map(r => r.sub_name))].join(T("、", ", "))}）。` +
                "以市政府的洪水图为准，买前请查市政府的 flood map 或 property report。",
                `The state's rough floodplain map for areas without a detailed flood study (Floodplain Assessment Overlay, ${[...new Set(qfao.map(r => r.sub_name))].join(", ")}). ` +
                "The council's flood map is what counts, so check the council's flood map or property report before buying.") };
      return { level: "info", flag: false, text: T("州政府的粗略洪水图里没有（这里不在布里斯班）", "Not on the state's rough flood map (outside Brisbane)"),
        detail: T("布里斯班以外的市政府有自己的洪水图（例如 Gold Coast、Logan、Moreton Bay、Ipswich），本页查不到。买前请查市政府的 flood map 或 property report。", "Councils outside Brisbane have their own flood maps (for example Gold Coast, Logan, Moreton Bay, Ipswich) that this page can't check. Check the council's flood map or property report before buying.") };
    }
  },
  {
    id: "fire", region: "QLD", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const [cls, bccRows] = await Promise.all([qldBushfireAt(site.pt).catch(() => null), arcQuery(LYB.bushfire, { ...siteGeom(site), outFields: "OVL2_DESC" })]);
      const bccLevel = Math.max(0, ...bccRows.map(r => /very high/i.test(r.OVL2_DESC) ? 3 : /^high/i.test(r.OVL2_DESC) ? 2 : /^medium/i.test(r.OVL2_DESC) ? 1 : 0.5));
      if (cls === null && !bccRows.length) return { level: "err", text: T("山火图读取失败，稍后点「重新检查」", "Couldn't read the bushfire map; try 'Check again' later") };
      const worst = Math.max(cls || 0, bccLevel);
      if (!worst) return { level: "ok", flag: false, text: T("不在山火易发区", "Not in a bushfire prone area"), detail: T("昆州山火易发区图（QFES 和 CSIRO）。", "Queensland bushfire prone area map (QFES and CSIRO).") };
      const cn = (GEP.en ? { 3: "very high bushfire intensity", 2: "high bushfire intensity", 1: "medium bushfire intensity", 0.5: "bushfire buffer (within 100 m of flammable vegetation)" } : { 3: "山火强度很高", 2: "山火强度高", 1: "山火强度中等", 0.5: "山火缓冲区（离易燃植被 100 米内）" })[worst];
      return { level: worst >= 3 ? "bad" : "warn", flag: true, text: T((site.ring ? "这块地附近：" : "这个位置："), (site.ring ? "Near this lot: " : "This spot: ")) + cn,
        detail: T("昆州山火易发区图（QFES 和 CSIRO）" + (bccRows.length ? "；布里斯班 City Plan 山火覆盖区：" + [...new Set(bccRows.map(r => r.OVL2_DESC))].join(T("、", ", ")) : "") +
                "。建房、扩建要做 BAL（山火攻击等级）评估，可能需要更贵的建材，房屋保险也可能更贵。",
                "Queensland bushfire prone area map (QFES and CSIRO)" + (bccRows.length ? "; Brisbane City Plan bushfire overlay: " + [...new Set(bccRows.map(r => r.OVL2_DESC))].join(", ") : "") +
                ". Building or extending needs a BAL (bushfire attack level) assessment and may need more expensive materials; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "QLD", name: T("规划", "Planning"),
    async run(site) {
      const [zone, bne, seq] = await Promise.all([qldZone(site), qldInBrisbane(site), arcQuery(LYQ.seqLand, atPoint(site.pt, { outFields: "rluc2023" }))]);
      if (bne && !zone.length) return { level: "info", text: T("布里斯班：这里没有规划分区（可能是道路或河流）", "Brisbane: no zoning here (possibly a road or river)") };
      if (zone.length) {
        const z = zone[0], cn = qldZoneCn(z.LVL2_ZONE || "");
        let detail = T("布里斯班 City Plan 2014：", "Brisbane City Plan 2014: ") + [z.LVL1_ZONE, z.LVL2_ZONE, z.ZONE_PREC_DESC].filter(Boolean).join(" / ") + T("。", ". ") + (z.NP ? T(`社区规划：${z.NP}。`, `Neighbourhood plan: ${z.NP}. `) : "");
        if (/Character residential/i.test(z.LVL2_ZONE || "")) detail += T("风貌住宅区：街区要保持老房子（timber and tin）的风格，拆除和大改都要审批。", "Character residential: the street must keep its old timber-and-tin character; demolition and major changes need approval.");
        else if (/Low density residential/i.test(z.LVL2_ZONE || "")) detail += T("低密度住宅区：主要是独立屋，分割地块和建双拼都有条件限制。", "Low density residential: mostly detached houses; subdividing or building a dual occupancy has conditions.");
        else if (/Low-medium density/i.test(z.LVL2_ZONE || "")) detail += T("中低密度住宅区：可以建联排、小型公寓，附近可能会有开发。", "Low-medium density residential: townhouses and small apartment buildings are allowed, so development may happen nearby.");
        return { level: "info", text: cn ? `${cn}（${z.LVL2_ZONE}）` : (z.LVL2_ZONE || z.LVL1_ZONE || T("没有查到分区", "No zone found")), detail };
      }
      if (seq.length) return { level: "info", text: T("东南昆州区域规划：", "SEQ regional plan: ") + (QLD_SEQ_CN[seq[0].rluc2023] || seq[0].rluc2023),
        detail: T("布里斯班以外的分区要看各市政府的规划方案（planning scheme）网上地图。", "Outside Brisbane, check the council's planning scheme online maps for zoning.") };
      return { level: "info", text: T("没有查到规划分区", "No zoning found"), detail: T("布里斯班以外的分区要看各市政府的规划方案（planning scheme）网上地图。", "Outside Brisbane, check the council's planning scheme online maps for zoning.") };
    }
  },
  {
    id: "heritage", region: "QLD", name: T("遗产", "Heritage"),
    async run(site) {
      const p = extra => atPoint(site.pt, extra);
      const [st, bh, local, ch] = await Promise.all([arcQuery(LYQ.heritage, p({ outFields: "placename,place_id" })),
        arcQuery(LYB.heritage, p({ outFields: "OVL2_DESC" })), arcQuery(LYB.localHeritage, p({ outFields: "DESCRIPTION" })), arcQuery(LYB.character, p({ outFields: "OVL2_DESC" }))]);
      const items = [...st.map(r => T(`${r.placename}（昆州遗产名录）`, `${r.placename} (Queensland Heritage Register)`)), ...(bh.length || local.length ? [T("布里斯班遗产覆盖区", "Brisbane heritage overlay")] : [])];
      if (items.length) return { level: "warn", text: T("在遗产名录：", "On a heritage list: ") + [...new Set(items)].join(T("、", ", ")),
        detail: T("拆除、改建、改外观通常要另外审批，翻新可能受限制。", "Demolition, alterations and changes to the outside usually need separate approval, and renovation may be restricted.") + (ch.length ? T("也在传统建筑风貌覆盖区。", " It is also in the traditional building character overlay.") : "") };
      if (ch.length) return { level: "warn", text: T("在传统建筑风貌覆盖区（Traditional building character）", "In the Traditional building character overlay"),
        detail: T("布里斯班的老房子保护：1946 年或更早建的房子拆除、搬走、大改外观都要审批，新建要配合街区风格。买来想推倒重建的要特别注意。", "Brisbane's protection for older houses: demolishing, removing or substantially changing the outside of a house built in 1946 or earlier needs approval, and new buildings must suit the street. Take particular care if you plan to knock down and rebuild.") };
      return { level: "ok", text: T("不在遗产名录或风貌覆盖区", "Not on a heritage list or in a character overlay") };
    }
  },
  {
    id: "coastal", region: "QLD", name: T("海岸", "Coastal"),
    async run(site) {
      const g = siteGeom(site);
      const [er, hi, med] = await Promise.all([LYQ.erosion, LYQ.stormHigh, LYQ.stormMed].map(u => arcQuery(u, { ...g, outFields: "objectid" })));
      const t = [er.length && T("海岸侵蚀区", "a coastal erosion area"), hi.length ? T("风暴潮淹没区（高风险）", "a storm tide inundation area (high risk)") : med.length && T("风暴潮淹没区（中风险）", "a storm tide inundation area (medium risk)")].filter(Boolean);
      if (!t.length) return { level: "ok", text: T("不在海岸侵蚀区或风暴潮区", "Not in a coastal erosion or storm tide area") };
      return { level: "warn", text: T("在" + t.join(T("、", ", ")), "In " + t.join(" and ")),
        detail: T("州海岸管理图：海岸侵蚀区以后可能被海水冲蚀，建房有限制；风暴潮区在大风暴时可能被海水淹。保险可能更贵。", "State coastal management mapping: erosion-prone areas may be washed away by the sea in future and building is restricted; storm tide areas may be flooded by seawater in big storms. Insurance may cost more.") };
    }
  },
  {
    id: "landslide", region: "QLD", name: T("滑坡", "Landslide"),
    async run(site) {
      const [bne, rows] = await Promise.all([qldInBrisbane(site), arcQuery(LYB.landslide, { ...siteGeom(site), outFields: "OVL2_DESC" })]);
      if (rows.length) return { level: "warn", text: T("在滑坡覆盖区（布里斯班 City Plan）", "In the landslide overlay (Brisbane City Plan)"), detail: T("坡地：建房、挖方前通常要做岩土（geotechnical）评估。", "Sloping land: a geotechnical assessment is usually needed before building or excavating.") };
      return bne ? { level: "ok", text: T("不在滑坡覆盖区", "Not in the landslide overlay") } : { level: "info", text: T("布里斯班以外没有公开的滑坡图", "No public landslide map outside Brisbane") };
    }
  },
  {
    id: "airport", region: "QLD", name: T("机场噪音", "Aircraft noise"),
    async run(site) {
      const rows = await arcQuery(LYB.anef, atPoint(site.pt, { outFields: "OVL2_DESC" }));
      if (!rows.length) return { level: "ok", text: T("不在布里斯班机场噪音区", "Not in a Brisbane Airport noise area") };
      const n = Math.max(...rows.map(r => +((r.OVL2_DESC || "").match(/(\d+)\s*$/) || [0, 0])[1]));
      return { level: "warn", text: T(`在布里斯班机场噪音预测区（ANEF ${n}）`, `In the Brisbane Airport noise forecast area (ANEF ${n})`), detail: T("飞机噪音预测区（ANEF）。数字越大越吵；20–25 有时会觉得吵，25 以上新建住宅可能要求隔音。", "Aircraft noise forecast area (ANEF). Higher numbers are noisier; 20–25 can feel noisy at times, and above 25 new homes may need noise insulation.") };
    }
  },
  {
    id: "acid", region: "QLD", name: T("酸性土", "Acid soils"),
    async run(site) {
      const all = await Promise.all(LYQ.acid.map(u => arcQuery(u, atPoint(site.pt, { outFields: "map_code,map_code_meaning" }))));
      const r = all.find(x => x.length)?.[0];
      if (!r) return { level: "ok", text: T("没有酸性硫酸盐土记录", "No acid sulfate soils recorded") };
      const m = r.map_code_meaning || "";
      if (/low probability/i.test(m)) return { level: "ok", text: T("酸性硫酸盐土可能性低", "Low probability of acid sulfate soils"), detail: T("州土壤调查：", "State soil survey: ") + m + T("。", ".") };
      return { level: "info", text: T("酸性硫酸盐土：", "Acid sulfate soils: ") + (/present/i.test(m) ? T("土里有", "present") : /potential|probab/i.test(m) ? T("可能有", "possible") : T("有记录", "recorded")),
        detail: T("州土壤调查：" + m + "。主要影响挖地基、泳池、地下排水等工程，可能需要额外处理；不影响日常居住。", "State soil survey: " + m + ". It mainly affects digging for foundations, pools and underground drainage, which may need extra treatment; it doesn't affect day-to-day living.") };
    }
  },
  // ---------- 南澳（SA）。没有公开的地块边界，按门牌地址的位置查；覆盖区大多来自 data/househunt/sa/overlays/（saOverlays） ----------
  {
    id: "strata", region: "SA", name: "Strata", main: true,
    async run(site) {
      const units = site.units || 0;
      const note = T("南澳没有公开的地籍资料，这里是按地址库里同一个门牌有几个单位来判断的，以产权证明为准" +
                   "（Certificate of Title：S 开头是 strata plan，C 开头是 community plan）。",
                   "SA has no public cadastre, so this is judged from how many units the address database has at this street number; the Certificate of Title is what counts " +
                   "(an S plan is a strata plan, a C plan a community plan). ");
      if (site.unit || units >= 1) return { level: "warn", flag: true,
        text: T(site.unit ? "地址有单位号：多半是 strata 或 community title" : "这个门牌下面有单位地址：多半是 strata 或 community title", site.unit ? "The address has a unit number: most likely strata or community title" : "There are unit addresses at this street number: most likely strata or community title"),
        detail: note + T("买之前要看 Form 1 卖方声明里的 corporation 资料：管理费、维修基金、有没有特别征费、规章（宠物、装修、出租）。", "Before buying, read the corporation details in the Form 1 vendor statement: fees, sinking fund, any special levies and by-laws (pets, renovations, renting).") };
      return { level: "info", flag: false, text: T("这个门牌只有一个地址：多半是独立产权（Torrens title）", "Only one address at this street number: most likely Torrens title (freehold)"),
        detail: note + T("community title 的房子（例如新开发的小区、联排）也可能每户有自己的门牌，要看产权证明和 Form 1。", "Community title homes (for example in new estates or townhouses) can also have their own street numbers, so check the title and the Form 1.") };
    }
  },
  {
    id: "flood", region: "SA", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const [main, gen, ev] = await Promise.all([6, 7, 8].map(l => arcQuery(`${LYS.flood}/${l}`, atPoint(site.pt, { outFields: "name" }))));
      const note = T("南澳规划（Planning and Design Code）的洪水覆盖区；Form 1 卖方声明和市政府可能有更详细的资料。", "Flood overlays in SA's Planning and Design Code; the Form 1 vendor statement and the council may have more detail.");
      if (main.length) return { level: "warn", flag: true, text: T("在洪水覆盖区（洪水研究显示有淹水风险）", "In a flood overlay (a flood study shows a risk of flooding)"),
        detail: T("Hazards (Flooding)：建房、扩建要满足最低地板高度等要求，保险可能更贵。", "Hazards (Flooding): building or extending must meet minimum floor levels and other requirements; insurance may cost more. ") + note };
      if (gen.length) return { level: "warn", flag: true, text: T("在一般洪水风险区（Flooding - General）", "In a general flood risk area (Flooding - General)"),
        detail: T("可能受洪水影响的地方（河流、溪流附近或地势低的地方），新建房屋的地板要比地面高一些。", "An area that may be affected by flooding (near rivers or creeks, or low-lying); new homes need floors a little above ground level. ") + note };
      if (ev.length) return { level: "info", flag: false, text: T("在需要洪水评估的地区（Flooding - Evidence Required）", "In an area needing a flood assessment (Flooding - Evidence Required)"),
        detail: T("这里的洪水风险还没有详细研究，开发时要证明不会被淹。", "Flood risk here hasn't been studied in detail; development must show it won't flood. ") + note };
      return { level: "ok", flag: false, text: T("不在洪水覆盖区", "Not in a flood overlay"), detail: note };
    }
  },
  {
    id: "fire", region: "SA", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const order = { BH: 6, BM: 5, BG: 4, BU: 3, BR: 2, BO: 1 };
      const ov = (await saOverlays(site)).filter(o => order[o.code]).sort((a, b) => order[b.code] - order[a.code]);
      if (!ov.length) return { level: "ok", flag: false, text: T("不在山火覆盖区", "Not in a bushfire overlay"), detail: T("南澳规划的山火覆盖区（Hazards (Bushfire)）。", "Bushfire overlays in SA's planning code (Hazards (Bushfire)).") };
      const w = ov[0].code, level = w === "BH" ? "bad" : order[w] >= 3 ? "warn" : "info";
      return { level, flag: level !== "info", text: T("在" + SA_OVL_CN[w], "In the " + SA_OVL_CN[w] + " overlay"),
        detail: T("南澳规划的山火覆盖区（" + [...new Set(ov.map(o => SA_OVL_CN[o.code]))].join(T("、", ", ")) + "）。建房、扩建要做 BAL（山火攻击等级）评估，" +
                "可能需要更贵的建材、防火空地和水箱，房屋保险也可能更贵。",
                "Bushfire overlays in SA's planning code (" + [...new Set(ov.map(o => SA_OVL_CN[o.code]))].join(", ") + "). Building or extending needs a BAL (bushfire attack level) assessment " +
                "and may need more expensive materials, defendable space and a water tank; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "SA", name: T("规划", "Planning"),
    async run(site) {
      const [zone, ov] = await Promise.all([arcQuery(`${LYS.base}/2`, atPoint(site.pt, { outFields: "name,value" })), saOverlays(site)]);
      const road = ov.filter(o => o.code === "FRW" || o.code === "FLRW");
      if (road.length) return { level: "bad", text: T("在道路拓宽范围（", "In a road widening area (") + [...new Set(road.map(o => SA_OVL_CN[o.code]))].join(T("、", ", ")) + T("）", ")"),
        detail: T("这块地有一部分在规划的道路拓宽范围内：政府将来可能征用这部分土地，建房要退后。买前一定要问清楚。" + (zone[0] ? `分区：${zone[0].name}。` : ""), "Part of this lot is in a planned road widening area: the government may acquire that part in future and buildings must be set back. Be sure to ask about it before buying." + (zone[0] ? ` Zone: ${zone[0].name}.` : "")) };
      if (!zone.length) return { level: "info", text: T("没有查到规划分区", "No zoning found") };
      const z = zone[0].name || "", cn = saZoneCn(z);
      return { level: "info", text: cn ? `${cn}（${z}）` : z,
        detail: T(`Planning and Design Code 分区：${z}${zone[0].value ? `（${zone[0].value}）` : ""}。`, `Planning and Design Code zone: ${z}${zone[0].value ? ` (${zone[0].value})` : ""}. `) + (SA_ZONE_NOTE[z] || "") +
                T("最小地块面积、限高等数字请在 SAPPA 查这个地址。", " Look up this address in SAPPA for figures such as minimum lot size and height limits.") };
    }
  },
  {
    id: "heritage", region: "SA", name: T("遗产", "Heritage"),
    async run(site) {
      const ov = (await saOverlays(site)).filter(o => SA_HERITAGE_COLORS[o.code]);
      if (!ov.length) return { level: "ok", text: T("不在遗产名录或风貌区", "Not on a heritage list or in a character area") };
      const label = o => o.code === "SHP" ? T(`州遗产名录（编号 ${o.value}）`, `State Heritage Register (no. ${o.value})`) : o.code === "HA" || o.code === "CA" ? `${SA_OVL_CN[o.code]} ${o.value}` : SA_OVL_CN[o.code];
      return { level: "warn", text: T("在" + [...new Set(ov.map(label))].join(T("、", ", ")), "In: " + [...new Set(ov.map(label))].join(", ")),
        detail: T("拆除、改建、改外观通常要另外审批，翻新可能受限制；历史保护区和风貌区里的普通房子推倒重建也会受限制。", "Demolition, alterations and changes to the outside usually need separate approval, and renovation may be restricted; knocking down and rebuilding ordinary houses in historic and character areas is restricted too.") };
    }
  },
  {
    id: "coastal", region: "SA", name: T("海岸", "Coastal"),
    async run(site) {
      const ov = (await saOverlays(site)).filter(o => o.code === "CF" || o.code === "COA");
      if (!ov.length) return { level: "ok", text: T("不在海岸洪水区或海岸区", "Not in a coastal flooding or coastal area") };
      const cf = ov.some(o => o.code === "CF");
      return { level: cf ? "warn" : "info", text: T("在" + [...new Set(ov.map(o => SA_OVL_CN[o.code]))].join(T("、", ", ")), "In: " + [...new Set(ov.map(o => SA_OVL_CN[o.code]))].join(", ")),
        detail: T(cf ? "海平面上升和风暴潮时可能被海水淹，建房要满足最低地板高度。" : "靠近海岸，建房要考虑海岸侵蚀、海平面上升。", cf ? "It may be flooded by seawater as sea levels rise and in storm surges; buildings must meet minimum floor levels." : "Close to the coast: building needs to allow for coastal erosion and sea-level rise.") };
    }
  },
  {
    id: "airport", region: "SA", name: T("机场噪音", "Aircraft noise"),
    async run(site) {
      const ov = (await saOverlays(site)).filter(o => o.code === "ANEF");
      if (!ov.length) return { level: "ok", text: T("不在机场噪音区", "Not in an aircraft noise area") };
      return { level: "warn", text: T("在机场噪音区（", "In an aircraft noise area (") + [...new Set(ov.map(o => o.value).filter(Boolean))].join(T("、", ", ")) + T("）", ")"),
        detail: T("飞机噪音预测区（ANEF）。数字越大越吵；新建住宅可能要求隔音。", "Aircraft noise forecast area (ANEF). Higher numbers are noisier; new homes may need noise insulation.") };
    }
  },
  {
    id: "acid", region: "SA", name: T("酸性土", "Acid soils"),
    async run(site) {
      const ov = (await saOverlays(site)).filter(o => o.code === "AS");
      if (!ov.length) return { level: "ok", text: T("不在酸性硫酸盐土覆盖区", "Not in an acid sulfate soils overlay") };
      return { level: "info", text: T("在酸性硫酸盐土覆盖区（沿海低地）", "In an acid sulfate soils overlay (low-lying coastal land)"),
        detail: T("挖地基、泳池、地下排水等工程要先调查，可能需要额外处理；不影响日常居住。", "Digging for foundations, pools or underground drainage needs investigating first and may need extra treatment; it doesn't affect day-to-day living.") };
    }
  },
  // ---------- 塔州（TAS）：theLIST。地块有产权类型（strata 很准）；规划覆盖区来自 Tasmanian Planning Scheme（tasPlan）；洪水另查 SES 全州洪水图 ----------
  {
    id: "strata", region: "TAS", name: "Strata", main: true,
    async run(site) {
      const rows = await arcQuery(LYT.parcel, atPoint(site.pt, { outFields: "VOLUME,FOLIO,PID,TENURE_TY" }));
      const sp = rows.find(r => TAS_STRATA.test(r.TENURE_TY));
      if (sp) {
        const vol = String(sp.VOLUME || "").trim();   // VOLUME 是文字（strata plan 编号）
        const n = site.units > 1 ? site.units : await arcCount(LYT.parcel, `VOLUME='${sq(vol)}' AND FOLIO>0 AND TENURE_TY IN ('Vertical Strata','Horizontal Strata')`);
        return { level: "warn", flag: true, text: T(`是 strata（strata plan ${vol}${n ? `，共 ${n} 个单位` : ""}）`, `Strata (strata plan ${vol}${n ? `, ${n} lots` : ""})`),
          detail: T("塔州 strata 的公共部分属于 body corporate。买之前要看 body corporate 的资料：每年的管理费、维修基金、有没有特别征费、" +
                    "规章（by-laws：宠物、装修、出租）、保险和建筑问题。小的 scheme 常常没有管理公司，要问清楚谁在管。",
                    "In Tasmania a strata scheme's common property belongs to the body corporate. Before buying, read the body corporate's records: annual contributions, " +
                    "the sinking fund, any special levies, by-laws (pets, renovations, renting), insurance and building issues. Small schemes often have no manager, so ask who looks after it.") };
      }
      if (rows.some(r => r.TENURE_TY === "Share Title")) return { level: "warn", flag: true, text: T("公司产权（share title / company title）", "Share title (company title)"),
        detail: T("买的是公司的股份，不是土地产权：很多银行不贷款或要求更高的首付，出租、转售要公司董事会同意。买前一定请律师看。", "You buy shares in a company rather than a title to the land: many banks won't lend or want a bigger deposit, and renting or selling needs the company board's approval. Have a lawyer check it before buying.") };
      const own = rows.find(r => r.TENURE_TY === "Freehold Title");
      if (own) return { level: "ok", flag: false, text: T("不是 strata（独立产权）", "Not strata (freehold)"),
        detail: T(`产权编号 ${own.VOLUME}/${own.FOLIO}（Freehold Title）。产权证明（title search）可以在 theLIST 买。`, `Title ${own.VOLUME}/${own.FOLIO} (Freehold Title). A title search can be bought on theLIST.`) };
      if (!rows.length) return { level: "info", text: T("这个位置查不到地块", "No lot found at this spot") };
      return { level: "info", flag: false, text: T("产权类型：", "Tenure: ") + (rows[0].TENURE_TY || "—"),
        detail: T("不是一般的独立产权或 strata，以产权证明为准。", "Not ordinary freehold or strata; the title is what counts.") };
    }
  },
  {
    id: "flood", region: "TAS", name: T("洪水", "Flood"), main: true,
    async run(site) {
      const [tp, fm] = await Promise.all([tasPlan(site), tasFloodMap(site).catch(() => null)]);
      const prone = tasCode(tp, 12).length > 0;
      // 有的市政府用特定地区规划标洪水风险（例如 Launceston 的防洪堤保护区 Flood Levee Protected Areas 和 Flood Risk Precincts）
      const gf = tp.gen.filter(r => /flood|inundation/i.test(r.OV_NAME || ""));
      const catCn = c => ({ Low: "低风险", Medium: "中风险", High: "高风险" })[c] || c;
      const gfNames = [...new Set(gf.map(r => { const c = String(r.OV_CAT || "").trim(); return String(r.OV_NAME).trim() + (c ? T(`（${catCn(c)}）`, ` (${c})`) : ""); }))];
      const gfHigh = gf.some(r => /high|H5|H6/i.test(`${r.OV_NAME} ${r.OV_CAT}`));
      const levee = gf.some(r => /levee/i.test(r.OV_NAME || ""));
      if (!fm && !prone && !gf.length) return { level: "err", text: T("洪水图读取失败，稍后点「重新检查」", "Couldn't read the flood map; try 'Check again' later") };
      const m = n => n < 0.1 ? T("不到 0.1 米", "under 0.1 m") : T(`约 ${n.toFixed(1)} 米`, `about ${n.toFixed(1)} m`);
      const whereZh = site.ring ? "地块" : "这个位置", whereEn = site.ring ? "The lot" : "This spot";
      const freq = fm && fm.d2 > 0 ? "2" : fm && fm.d1 > 0 ? "1" : null;
      const proneTxt = (prone ? T("在市政府规划的洪水易发区（Flood-prone Hazard Areas Code）：建房、扩建要做洪水评估，地板要高于洪水位。", "It is in a council flood-prone area (Flood-prone Hazard Areas Code): building or extending needs a flood assessment and floors above the flood level. ") : "") +
        (gf.length ? T(`市政府规划的洪水风险区：${gfNames.join("、")}${levee ? "（防洪堤保护的地方，堤坝失效或洪水超过堤顶时会被淹）" : ""}。`, `Council flood risk area: ${gfNames.join(", ")}${levee ? " (land protected by flood levees floods if a levee fails or is overtopped)" : ""}. `) : "");
      const sfm = fm ? T("SES 全州洪水图（Tasmanian Strategic Flood Map，按模型计算）：", "SES Tasmanian Strategic Flood Map (modelled): ") +
        ([fm.d2 > 0 && T(`50 年一遇 ${m(fm.d2)}`, `1-in-50-year ${m(fm.d2)}`), fm.d1 > 0 && T(`百年一遇 ${m(fm.d1)}`, `1-in-100-year ${m(fm.d1)}`), fm.d05 > 0 && T(`两百年一遇 ${m(fm.d05)}`, `1-in-200-year ${m(fm.d05)}`)].filter(Boolean).join(T("、", ", ")) ||
         T("50 年、百年、两百年一遇的洪水都没有淹到", "not reached by a 1-in-50, 1-in-100 or 1-in-200-year flood")) +
        (fm.h ? T(`，百年一遇的危险等级 H${fm.h}`, `; 1-in-100-year hazard H${fm.h}`) : "") + (fm.over ? T("（主要是暴雨地表径流）", " (mostly overland flow from heavy rain)") : "") + T("。", ". ") +
        (fm.h >= 5 ? T("H5、H6 表示水深流急，房屋本身也有危险。", "H5 and H6 mean deep, fast water that is dangerous even for buildings. ") : "") : T("SES 全州洪水图这次没读到。", "The SES statewide flood map couldn't be read this time. ");
      if (prone || freq || gf.length) return { level: (fm && fm.h >= 5) || gfHigh ? "bad" : "warn", flag: true,
        text: freq ? T(`${whereZh}会被${freq === "2" ? " 50 年一遇" : "百年一遇"}的洪水淹到（${m(freq === "2" ? fm.d2 : fm.d1)}）`, `${whereEn} would be flooded in a ${freq === "2" ? "1-in-50-year" : "1-in-100-year"} flood (${m(freq === "2" ? fm.d2 : fm.d1)})`)
                   : prone ? T(`${whereZh}在市政府规划的洪水易发区`, `${whereEn} is in a council flood-prone area`)
                   : T(`${whereZh}在市政府规划的洪水风险区${levee ? "（防洪堤保护区）" : ""}`, `${whereEn} is in a council flood risk area${levee ? " (protected by levees)" : ""}`),
        detail: sfm + proneTxt + T("保险可能更贵，买前一定要问保险报价。全州洪水图是策略性的，不能代替市政府的详细评估。", "Insurance may cost more, so get a quote before buying. The statewide map is strategic and no substitute for the council's detailed assessment.") };
      if (fm.d05 > 0) return { level: "info", flag: false, text: T(`${whereZh}只有两百年一遇的大洪水才会淹到`, `${whereEn} would only be flooded in a 1-in-200-year flood`),
        detail: sfm + T("一般不影响建房和贷款，保险可能稍贵。", "This usually doesn't affect building or loans, but insurance may cost a little more.") };
      return { level: "ok", flag: false, text: T("不在洪水区", "Not in a flood area"),
        detail: T("SES 全州洪水图（50 年、百年、两百年一遇）和市政府规划的洪水易发区都没有。全州洪水图是按模型算的，小溪和排水沟附近仍可能积水。", "Not on the SES statewide flood map (1-in-50, 1-in-100 and 1-in-200-year floods) or in a council flood-prone area. The statewide map is modelled, so land near small creeks and drains can still flood.") };
    }
  },
  {
    id: "fire", region: "TAS", name: T("山火", "Bushfire"), main: true,
    async run(site) {
      const [tp, burnt] = await Promise.all([tasPlan(site), arcQuery(LYT.fires, { ...siteGeom(site), where: "FIRE_TYPE='Bushfire'", outFields: "FIRE_NAME,IGN_SEASON" }).catch(() => [])]);
      const bpa = tasCode(tp, 13).length + tasKbo(tp, "120.FRE").length > 0;
      const season = v => { const t = String(Math.round(v || 0)); return t.length === 8 ? `${t.slice(0, 4)}–${t.slice(6)}` : ""; };
      const hist = [...new Set(burnt.map(r => [r.FIRE_NAME, season(r.IGN_SEASON) && T(`（${season(r.IGN_SEASON)}）`, ` (${season(r.IGN_SEASON)})`)].filter(Boolean).join("")))].slice(0, 3);
      const histTxt = hist.length ? T(`最近 10 个火季这里烧过山火：${hist.join("、")}。`, `A bushfire burnt here in the last 10 fire seasons: ${hist.join(", ")}. `) : "";
      const code = T("塔州规划的山火易发区（Bushfire-prone Areas Code）", "Bushfire-prone areas in Tasmania's planning scheme (Bushfire-prone Areas Code)");
      if (!bpa) return { level: hist.length ? "info" : "ok", flag: false,
        text: hist.length ? T("最近 10 年烧过山火（不在山火易发区）", "Burnt in a bushfire in the last 10 years (not in a bushfire-prone area)") : T("不在山火易发区", "Not in a bushfire-prone area"),
        detail: histTxt + code + T("。", ".") };
      return { level: "warn", flag: true, text: T(site.ring ? "地块（全部或部分）在山火易发区" : "这个位置在山火易发区", site.ring ? "All or part of the lot is bushfire-prone" : "This spot is bushfire-prone"),
        detail: histTxt + code + T("：建房、扩建、分割地块要做山火评估（BAL 山火攻击等级），可能需要更贵的建材、防火空地和水源，房屋保险也可能更贵。",
                                   ": building, extending or subdividing needs a bushfire assessment (BAL, bushfire attack level) and may need more expensive materials, defendable space and a water supply; home insurance may also cost more.") };
    }
  },
  {
    id: "planning", region: "TAS", name: T("规划", "Planning"),
    async run(site) {
      const tp = await tasPlan(site);
      const z = tp.zone[0], kz = tp.kz[0];
      const zone = z ? tasZoneName(z.ZONE) : kz ? tasZoneName(kz.ZONE) : "";
      const lps = z ? String(z.LPS || "").replace(/ Local Provisions Schedule$/, "") : "";
      const scheme = z ? T(`Tasmanian Planning Scheme（${lps}）`, `Tasmanian Planning Scheme (${lps})`) : kz ? T("Kingborough 临时规划（Interim Planning Scheme）", "Kingborough Interim Planning Scheme") : "";
      const extra = [];
      const saps = [...new Set(tp.gen.filter(r => /Specific Area Plan/i.test(r.OV_TYPE || "") && r.OV_NAME).map(r => r.OV_NAME))];
      if (saps.length) extra.push(T(`特定地区规划：${saps.join("、")}（有额外的建筑和用途规定）。`, `Specific area plan: ${saps.join(", ")} (extra building and use rules). `));
      const elec = tasCode(tp, 4).length + tasKbo(tp, "120.ETI").length > 0;
      if (elec) extra.push(T("在输电线路或变电站保护范围内，建房有限制。", "It is within an electricity transmission corridor or substation protection area, which restricts building. "));
      const att = tasCode(tp, 9).length + tasKbo(tp, "120.ATT").length > 0;
      if (att) extra.push(T("在 attenuation area 里：附近有可能产生噪音、气味的工厂或设施（例如污水处理厂、采石场）。", "It is in an attenuation area: a nearby factory or facility (for example a sewage plant or quarry) may cause noise or smells. "));
      if (tasCode(tp, 7).length + tasKbo(tp, "120.BPA").length + tasKbo(tp, "120.WCP").length) extra.push(T("有自然保护覆盖区（优先保护植被、水道和海岸保护区），砍树和挖填土要审批。", "It has a natural assets overlay (priority vegetation, or waterway and coastal protection), so clearing trees and earthworks need approval. "));
      if (tasCode(tp, 8).length + tasKbo(tp, "120.SCN").length) extra.push(T("在风景保护区，建筑的外观和高度有限制。", "It is in a scenic protection area, which limits building appearance and height. "));
      const fut = tasCode(tp, 3).filter(r => /^Future major/i.test(r.OV_NAME || ""));
      if (fut.length) return { level: "bad", text: T("在规划的未来主要道路或铁路范围", "In a planned future major road or railway area"),
        detail: T("这块地有一部分在规划的未来道路或铁路范围内：政府将来可能征用，建房受限制。买前一定要问清楚。", "Part of this lot is in a planned future road or railway area: the government may acquire it in future and building is restricted. Be sure to ask about it before buying. ") +
                (zone ? T(`分区：${zone}。`, `Zone: ${zone}. `) : "") + extra.join("") };
      if (!zone) return { level: "info", text: T("没有查到规划分区", "No zoning found"), detail: extra.join("") || undefined };
      const cn = TAS_ZONE_CN[zone];
      return { level: elec || att ? "warn" : "info", text: cn ? `${cn}（${zone}）` : zone,
        detail: T(`${scheme}的分区：${zone}。`, `${scheme} zone: ${zone}. `) + (TAS_ZONE_NOTE[zone] || "") + extra.join("") +
                T("最小地块面积、限高等规定请看市政府的规划方案（planning scheme）。", "For minimum lot sizes, height limits and other rules, see the council's planning scheme.") };
    }
  },
  {
    id: "heritage", region: "TAS", name: T("遗产", "Heritage"),
    async run(site) {
      const [tp, thr] = await Promise.all([tasPlan(site), arcQuery(`${LYT.heritage}/0`, atPoint(site.pt, { outFields: "THR_ID,THR_NAME,REG_STATUS" }))]);
      const local = [...new Set([...tasCode(tp, 6).map(r => r.OV_NAME), ...tasKbo(tp, "120.HER").map(() => "Heritage Precinct")].filter(Boolean))];
      const state_ = thr.map(r => T(`${r.THR_NAME}（塔州遗产名录 ${r.THR_ID}${/Provision/i.test(r.REG_STATUS || "") ? "，临时登记" : ""}）`, `${r.THR_NAME} (Tasmanian Heritage Register ${r.THR_ID}${/Provision/i.test(r.REG_STATUS || "") ? ", provisionally registered" : ""})`));
      if (!state_.length && !local.length) return { level: "ok", text: T("不在遗产名录或遗产区", "Not on a heritage list or in a heritage precinct") };
      const serious = state_.length || local.some(n => /place|precinct/i.test(n) && !/archaeolog/i.test(n));
      return { level: serious ? "warn" : "info", text: T("遗产：", "Heritage: ") + [...state_, ...local.map(n => tasCn(TAS_HERITAGE_CN, n))].join(T("、", ", ")),
        detail: serious ? T("拆除、改建、改外观通常要另外审批，翻新可能受限制；遗产区里的普通房子推倒重建也会受限制。", "Demolition, alterations and changes to the outside usually need separate approval and renovation may be restricted; knocking down and rebuilding ordinary houses in heritage precincts is restricted too.")
                        : T("考古潜力区或重要树木：挖地基、砍树前要先看规划要求。", "Archaeological potential or significant trees: check the planning rules before digging foundations or removing trees.") };
    }
  },
  {
    id: "landslide", region: "TAS", name: T("滑坡", "Landslip"),
    async run(site) {
      const tp = await tasPlan(site);
      const rank = { "High landslip hazard band": 4, "Medium-active landslip hazard band": 3, "Medium landslip hazard band": 2, "Low landslip hazard band": 1 };
      const rows = tasCode(tp, 15).sort((a, b) => (rank[b.OV_NAME] || 0) - (rank[a.OV_NAME] || 0));
      const kb = tasKbo(tp, "120.LDS").length > 0;
      if (!rows.length && !kb) return { level: "ok", text: T("不在滑坡危险区", "Not in a landslip hazard band") };
      const w = rows.length ? (rank[rows[0].OV_NAME] || 1) : 2;
      const name = rows.length ? (GEP.en ? rows[0].OV_NAME.toLowerCase() : { 4: "高", 3: "中（活跃）", 2: "中", 1: "低" }[w] + "滑坡危险区") : T("Kingborough 滑坡危险区", "Kingborough landslide hazard area");
      return { level: w >= 3 ? "bad" : w === 2 ? "warn" : "info", text: T("在" + (/^[A-Za-z]/.test(name) ? " " : "") + name, "In the " + name),
        detail: T("塔州矿产资源局（MRT）的滑坡危险图，写进了规划（Landslip Hazard Code）。在危险区建房、挖方、改排水要做岩土（geotechnical）评估；高危险区和活跃滑坡区建房受严格限制，保险也可能受影响。",
                  "Mineral Resources Tasmania's landslide hazard mapping, written into the planning scheme (Landslip Hazard Code). Building, excavating or changing drainage in a hazard band needs a geotechnical assessment; building in high and medium-active bands is strictly limited, and insurance may be affected.") };
    }
  },
  {
    id: "coastal", region: "TAS", name: T("海岸", "Coastal"),
    async run(site) {
      const tp = await tasPlan(site);
      const names = [...new Set([...tasCode(tp, 10), ...tasCode(tp, 11)].map(r => r.OV_NAME).filter(Boolean)
        .concat(tasKbo(tp, "120.CEH").length ? ["Coastal erosion hazard area"] : [], tasKbo(tp, "120.SLR").length ? ["Coastal inundation hazard area"] : []))];
      if (!names.length) return { level: "ok", text: T("不在海岸侵蚀区或海水淹没区", "Not in a coastal erosion or inundation area") };
      const w = Math.max(...names.map(n => /^High/i.test(n) ? 3 : /^Medium/i.test(n) ? 2 : 1));
      return { level: w === 3 ? "bad" : w === 2 ? "warn" : "info", text: T("在", "In: ") + names.map(n => tasCn(TAS_COAST_CN, n)).join(T("、", ", ")),
        detail: T("塔州规划的海岸侵蚀和海水淹没危险区（按海平面上升预测画的）：高危险区以后可能被海水冲蚀或淹没，建房受严格限制；中、低危险区建房要满足地板高度等要求。保险可能更贵。",
                  "Coastal erosion and inundation hazard bands in Tasmania's planning scheme (mapped with projected sea-level rise): high bands may be eroded or flooded by the sea in future and building is strictly limited; medium and low bands need minimum floor levels and other measures. Insurance may cost more.") };
    }
  },
  {
    id: "contam", region: "TAS", name: T("污染", "Contamination"),
    async run(site) {
      const tp = await tasPlan(site);
      if (tasCode(tp, 14).length) return { level: "warn", text: T("在可能污染的土地范围（Potentially contaminated land）", "In a potentially contaminated land area"),
        detail: T("市政府在规划里标出的可能污染的土地（例如以前的加油站、工厂、垃圾场）：开发前要做环境评估。", "Land the council has marked in the planning scheme as potentially contaminated (for example a former service station, factory or tip): an environmental site assessment is needed before development.") };
      return { level: "ok", text: T("规划里没有标为可能污染", "Not marked as potentially contaminated in the planning scheme"),
        detail: T("只有部分市政府在规划里标了可能污染的土地；以前的用途可以问卖家或查市政府的资料。", "Only some councils mark potentially contaminated land in the planning scheme; ask the seller or the council about past uses.") };
    }
  },
  {
    id: "noise", region: "TAS", name: T("交通噪音", "Transport noise"),
    async run(site) {
      const tp = await tasPlan(site);
      if (tasCode(tp, 3).some(r => /attenuation/i.test(r.OV_NAME || ""))) return { level: "warn", text: T("靠近主要道路或铁路（噪音缓冲区）", "Near a major road or railway (noise buffer)"),
        detail: T("规划里的道路、铁路噪音缓冲区（Road or railway attenuation area）：新建住宅可能要求隔音。", "A road or railway noise buffer in the planning scheme (road or railway attenuation area): new homes may need noise insulation.") };
      return { level: "ok", text: T("不在主要道路或铁路的噪音缓冲区", "Not in a major road or railway noise buffer") };
    }
  },
  {
    id: "airport", region: "TAS", name: T("机场噪音", "Aircraft noise"),
    async run(site) {
      const tp = await tasPlan(site);
      if (tasCode(tp, 16).some(r => /noise/i.test(r.OV_NAME || ""))) return { level: "warn", text: T("在机场噪音区（Airport noise exposure area）", "In an airport noise exposure area"),
        detail: T("规划里的机场噪音区（按飞机噪音预测 ANEF 画的）：新建住宅可能要求隔音，早晚可能会被飞机吵到。", "The planning scheme's airport noise area (based on ANEF aircraft noise forecasts): new homes may need noise insulation, and planes may be noisy early and late in the day.") };
      return { level: "ok", text: T("不在机场噪音区", "Not in an aircraft noise area") };
    }
  },
  {
    id: "acid", region: "TAS", name: T("酸性土", "Acid soils"),
    async run(site) {
      const [tp, rows] = await Promise.all([tasPlan(site), arcQuery(LYT.acid, atPoint(site.pt, { outFields: "ASS_PROBAB" }))]);
      if (rows.some(r => r.ASS_PROBAB === "High") || tasKbo(tp, "120.ASS").length) return { level: "info", text: T("可能有酸性硫酸盐土（沿海低地）", "Acid sulfate soils likely (low-lying coastal land)"),
        detail: T("塔州沿海酸性硫酸盐土图（可能性高）。主要影响挖地基、泳池、地下排水等工程，可能需要额外处理；不影响日常居住。", "Tasmania's coastal acid sulfate soils map (high probability). It mainly affects digging for foundations, pools and underground drainage, which may need extra treatment; it doesn't affect day-to-day living.") };
      return { level: "ok", text: rows.length ? T("酸性硫酸盐土可能性低", "Low probability of acid sulfate soils") : T("没有酸性硫酸盐土记录", "No acid sulfate soils recorded") };
    }
  },
  // ---------- 面积（六个州共用一项，按州查不同的图层，见下面 areaCheck）：土地面积、房屋占地、strata 单位面积 ----------
  { id: "area", name: T("面积", "Area"), main: true, run: (site, cand) => areaCheck(site, cand) },
  // ---------- 犯罪率和学校：不用去政府服务器查，直接用 data/househunt/ 里的数据现算（live），所以总是最新的 ----------
  // 区域房价：用 prices.json 现算（ABS 每年更新，数字总是最新的）；租房时换成「区域租金」（西澳的押金登记，见 rentCheck）
  { id: "price", get name() { return isRent() ? T("区域租金", "Area rents") : T("区域房价", "Area prices"); }, main: true, live: c => isRent() ? rentCheck(c) : priceCheck(c) },
  { id: "crime", name: T("犯罪率", "Crime"), main: true, live: c => crimeCheck(c) },
  { id: "school", name: T("学校", "Schools"), main: true, live: c => schoolCheck(c) },
  // ---------- 风水（assets/fengshui.js；结果在 c.fengshui，后台查，见上面 refreshFengshui） ----------
  { id: "fengshui", name: T("风水", "Feng shui"), main: true, later: !FS_READY, live: c => fengshuiResult(c) },
];
// 当前州要做的检查
const activeChecks = (region = state.region) => CHECKS.filter(c => !c.later && (!c.region || c.region === region));
const checkDef = id => activeChecks().find(c => c.id === id);
const LEVEL = GEP.en ? { ok: ["✓", "OK"], info: ["i", "Info"], warn: ["!", "Note"], bad: ["✗", "Risk"], err: ["?", "Unavailable"], pending: ["…", "Checking"] } : { ok: ["✓", "正常"], info: ["i", "信息"], warn: ["!", "注意"], bad: ["✗", "风险"], err: ["?", "查不到"], pending: ["…", "查询中"] };
// 某个候选房源某一项检查的结果
// 正在查的候选房源已经查完的那几项（只放在内存里，不保存；全部查完后才写进 c.checks）
const partialChecks = new Map();
// 以前查过、但那时还没有这一项（例如后来加的「面积」）：先看正在补查的结果（fillMissingChecks）
const resultOf = (def, c) => def.live ? def.live(c) : (c.checks && c.checks[def.id]) || (partialChecks.get(c.id) || {})[def.id];

// ============================================================
//  面积（2026-12-05 加入）。各州公开的不一样：
//  · 土地：有官方登记面积就用（新州近年新登记的地块 planlotarea、昆州全州 lot_area、塔州部分地块 MEAS_AREA），其他按地块边界算（和地契一般只差几个百分点）；南澳没有地块资料
//  · 房屋占地（屋顶轮廓）：昆州（激光扫描自动生成，带高度，按项目区）、塔州（theLIST）；其他州没有公开的逐栋轮廓
//  · strata 单位：只有塔州的地籍图上有每个单位的面积
//  · 实际使用面积（室内）：哪个州都没有公开数据，用户自己在候选房源里填（c.floor、c.internal），卡片上算每平米价格
// ============================================================
const m2 = v => Math.round(v).toLocaleString("en-US");
const AREA_LINK = { u: "#areaCard", t: T("面积怎么看、怎么算 ↓", "How to read and compare areas ↓") };
// 官方登记的土地面积：{ m2, what（哪块地）, src（来源） }；这个州没有或这块地没有时返回 null
async function officialLand(site, region) {
  if (region === "NSW") {
    const rows = await arcQuery(LYN.lot, atPoint(site.pt, { outFields: "planlabel,lotnumber,planlotarea,planlotareaunits" }));
    const r = rows.find(x => x.planlotarea > 0);
    return r ? { m2: r.planlotarea * (/hect/i.test(r.planlotareaunits || "") ? 10000 : 1), what: `${r.lotnumber ? "Lot " + r.lotnumber + " " : ""}${r.planlabel}`,
                 src: T("新州 Spatial Services 地籍图", "NSW Spatial Services cadastre") } : null;
  }
  if (region === "QLD") {
    const rows = await arcQuery(LYQ.parcel, atPoint(site.pt, { outFields: "lot,plan,lot_area,cover_typ" }));
    const r = rows.find(x => x.cover_typ === "Base" && x.lot_area > 0) || rows.find(x => x.lot_area > 0);
    return r ? { m2: r.lot_area, what: `Lot ${r.lot} ${r.plan}`, src: T("昆州地籍图 DCDB", "Queensland cadastre DCDB") } : null;
  }
  if (region === "TAS") {
    const rows = await arcQuery(LYT.parcel, atPoint(site.pt, { outFields: "VOLUME,FOLIO,TENURE_TY,MEAS_AREA" }));
    // strata 的整块地是 body corporate 那一块（它的 MEAS_AREA 一般是 0）；一般地块是 Freehold Title
    const r = rows.find(x => x.MEAS_AREA > 0 && !/Strata/.test(x.TENURE_TY || ""));
    return r ? { m2: r.MEAS_AREA, what: `${String(r.VOLUME).trim()}/${r.FOLIO}`, src: T("theLIST 地籍图的测量面积", "theLIST cadastre, measured area") } : null;
  }
  return null;
}
// 地块上的房屋轮廓（昆州、塔州）：[{ area, inLot（在地块里的面积）, share, h（昆州：最高处离地面几米）, year（昆州：激光扫描年份） }]，大的在前
async function buildingsOn(site, region) {
  const qld = region === "QLD";
  const rows = await arcQuery(qld ? LYQ.buildings : LYT.buildings, { ...onArea(site.ring), returnGeometry: true, outSR: 4326,
    ...(qld ? { where: "status='Current'", outFields: "bsm_max,dtm_centre,capturestartdate" } : { outFields: "BUILD_TY" }) });
  return rows.filter(r => r._geom && r._geom.rings && r._geom.rings.length).map(r => {
    const area = geomArea(r._geom.rings), share = shareInLot(r._geom.rings, site.ring);
    const h = qld && typeof r.bsm_max === "number" && typeof r.dtm_centre === "number" ? r.bsm_max - r.dtm_centre : null;
    return { area, share, inLot: area * share, h: h > 1 && h < 300 ? h : null, year: qld && r.capturestartdate ? new Date(r.capturestartdate).getFullYear() : null };
  }).filter(b => b.inLot >= 8).sort((a, b) => b.inLot - a.inLot);
}
// 塔州 strata：这个 plan 每个单位的面积，和候选房源那个单位（按单位号找门牌的产权编号 PID）
async function tasUnitAreas(site, unit) {
  const lot = await arcQuery(LYT.parcel, atPoint(site.pt, { outFields: "VOLUME,TENURE_TY" }));
  const sp = lot.find(r => TAS_STRATA.test(r.TENURE_TY || "")); if (!sp) return null;
  const vol = String(sp.VOLUME || "").trim();
  const [lots, addrs] = await Promise.all([
    arcQuery(LYT.parcel, { where: `VOLUME='${sq(vol)}' AND FOLIO>0 AND TENURE_TY IN ('Vertical Strata','Horizontal Strata')`, outFields: "FOLIO,PID,MEAS_AREA,COMP_AREA", resultRecordCount: 2000 }),
    unit ? arcQuery(LYT.address, { ...onArea(site.ring), outFields: "PID,UNIT_NUMB", resultRecordCount: 2000 }) : []]);
  const size = r => r.MEAS_AREA > 0 ? r.MEAS_AREA : r.COMP_AREA;
  const sizes = lots.map(size).filter(v => v > 0);
  if (!sizes.length) return null;
  const a = unit && addrs.find(x => x.UNIT_NUMB != null && String(x.UNIT_NUMB).toUpperCase() === String(unit).toUpperCase());
  const mine = a && lots.find(r => r.PID && String(r.PID) === String(a.PID));
  return { vol, n: lots.length, min: Math.min(...sizes), max: Math.max(...sizes), mine: mine ? { m2: size(mine), plan: mine.MEAS_AREA > 0 } : null };
}
async function areaCheck(site, cand) {
  const region = (cand && cand.region) || state.region;
  const noInternal = isRent()   // 租房的候选：不算每平米价格（见 perM2Line）
    ? T("实际使用面积（室内居住面积）哪个州都没有公开数据：看房源的平面图，可以在下面「填写 / 修改房源信息」里填上。",
        "No state publishes internal living area: check the listing's floor plan, and you can enter it under 'Add or edit property details'.")
    : T("实际使用面积（室内居住面积）哪个州都没有公开数据：看房源的平面图或卖房合同，在下面「填写 / 修改房源信息」里填上，卡片上就会算每平米价格。",
        "No state publishes internal living area: check the listing's floor plan or the contract, then enter it under 'Add or edit property details' to see the price per m².");
  if (!site.ring) return { level: "info", text: T("查不到（南澳没有公开的地块资料）", "Not available (SA has no public lot data)"), links: [AREA_LINK],
    detail: T("南澳没有公开的地块边界，所以看不到土地面积，也没有公开的房屋轮廓。土地面积以地契（Certificate of Title）为准，房源上一般也会写。", "SA has no public lot boundaries, so land size can't be shown, and there is no public building outline data either. The Certificate of Title has the land size, and listings usually show it too.") + "\n" + noInternal };
  const strata = !!(cand && cand.checks && cand.checks.strata && cand.checks.strata.flag);
  const hasBld = region === "QLD" || region === "TAS";
  const [land, blds, units] = await Promise.all([
    officialLand(site, region).catch(() => null),
    hasBld ? buildingsOn(site, region).catch(() => undefined) : null,   // undefined = 这次没查到（服务器没回应）
    region === "TAS" && strata ? tasUnitAreas(site, site.unit || (cand && cand.unit)).catch(() => null) : null]);
  const calc = site.area;
  const landM2 = land ? land.m2 : calc;
  const text = [], detail = [];
  // 塔州 strata：先写这个单位的面积
  if (units && units.mine) text.push(T(`单位 ${site.unit || cand.unit}：${m2(units.mine.m2)} m²`, `Unit ${site.unit || cand.unit}: ${m2(units.mine.m2)} m²`));
  // 土地
  if (landM2) text.push(strata ? (land ? T(`整块地 ${m2(landM2)} m²（官方登记，多户共用）`, `whole site ${m2(landM2)} m² (registered, shared)`) : T(`整块地约 ${m2(landM2)} m²（多户共用）`, `whole site about ${m2(landM2)} m² (shared)`))
                               : (land ? T(`土地 ${m2(landM2)} m²（官方登记）`, `land ${m2(landM2)} m² (registered)`) : T(`土地约 ${m2(landM2)} m²（按地块边界算）`, `land about ${m2(landM2)} m² (from the lot boundary)`)));
  if (land) {
    detail.push(T(`土地面积是官方登记的（${land.what}，${land.src}）。按地块边界算约 ${m2(calc)} m²。`, `The land size is the registered area (${land.what}, ${land.src}). From the lot boundary it is about ${m2(calc)} m².`) +
      (calc && Math.abs(land.m2 - calc) / land.m2 > 0.1 ? T("两个数差得比较多：这个门牌可能包括几块地，或者地块图画得不准；以地契为准。", " The two differ a lot: this address may cover several lots, or the lot map may be inaccurate; the title is what counts.") : ""));
  } else {
    detail.push(({ NSW: T("这块地没有官方登记面积（新州只有近年新登记的地块有），", "This lot has no registered area (in NSW only recently registered lots do), so it is "),
                   TAS: T("theLIST 没有这块地的测量面积，", "theLIST has no measured area for this lot, so it is "),
                   QLD: T("没查到官方登记面积，", "No registered area was found, so it is ") }[region] || T("这个州公开的地块资料里没有登记面积，", "This state's public lot data has no registered areas, so it is ")) +
      T("土地面积是按地块边界算的，和地契（Certificate of Title）上的一般只差几个百分点，以地契为准。", "calculated from the lot boundary; it is usually within a few per cent of the Certificate of Title, which is what counts."));
  }
  if (strata) {
    detail.push(T("strata 的土地是全体业主共有的。", "In a strata scheme the land is owned by all the owners together. ") +
      (units ? (units.mine ? T(`单位 ${site.unit || cand.unit} 在 theLIST 地籍图上是 ${m2(units.mine.m2)} m²${units.mine.plan ? "（strata plan 上的面积）" : "（按图上画的算，strata plan 上的可能不同）"}；`, `Unit ${site.unit || cand.unit} is ${m2(units.mine.m2)} m² on theLIST cadastre${units.mine.plan ? " (the strata plan area)" : " (measured from the map; the strata plan may differ)"}; `)
                           : T("加入候选时写上单位号（例如 3/12 …），就能显示那一个单位的面积；", "Add the home with its unit number (e.g. 3/12 …) to see that unit's area; ")) +
                T(`这个 strata（${units.vol}）共 ${units.n} 个单位，每个 ${m2(units.min)}–${m2(units.max)} m²。可能包括阳台、庭院或车位，以 strata plan 为准。`, `this strata scheme (${units.vol}) has ${units.n} units of ${m2(units.min)}–${m2(units.max)} m² each. That may include balconies, courtyards or car spaces; the strata plan is what counts.`)
             : T("每个单位自己的面积在 strata plan（维州叫 plan of subdivision）上，公开地图里没有：新州、维州的卖房合同一般会附上，其他州可以向中介要。strata 面积可能包括阳台、车位、储藏间。",
                 "Each unit's own area is on the strata plan (in Victoria, the plan of subdivision), not on public maps: NSW and Victorian contracts usually include it; elsewhere ask the agent. A strata area may include the balcony, car space and storage.")));
  }
  // 房屋占地
  if (blds && blds.length) {
    const total = blds.reduce((s, b) => s + b.inLot, 0), big = blds[0];
    text.push(strata ? T(`楼房占地约 ${m2(total)} m²`, `buildings cover about ${m2(total)} m²`) : T(`房屋占地约 ${m2(total)} m²`, `buildings cover about ${m2(total)} m²`));
    let d = T("房屋占地是从空中看屋顶盖住的面积（包括车库、有顶的 alfresco），不是居住面积；两层的房子建筑面积大约是它的两倍。", "The building footprint is the area under the roof seen from above (including the garage and any covered alfresco), not the living area; a two-storey house has roughly twice this floor area. ");
    if (blds.length > 1) d += T(`地块上有 ${blds.length} 个建筑，最大的约 ${m2(big.inLot)} m²（小的可能是车棚、棚屋等）。`, `There are ${blds.length} structures on the lot; the largest is about ${m2(big.inLot)} m² (smaller ones may be carports or sheds). `);
    if (big.h) d += T(`最大那个最高处离地面约 ${big.h.toFixed(1)} 米（一般单层约 4–6 米、两层约 7–9 米；昆州的高脚屋只有一层住人也可能到 7 米，坡地上不准）。`, `Its highest point is about ${big.h.toFixed(1)} m above the ground (a single-storey house is usually 4–6 m, two storeys 7–9 m; a Queensland highset can reach 7 m with one living level, and slopes make it less reliable). `);
    if (blds.some(b => b.share < 0.85)) d += T("有建筑跨过地块边界（例如和隔壁连在一起），只算了地块里面的部分。", "A building crosses the lot boundary (for example it is joined to the neighbour's), so only the part inside the lot is counted. ");
    const yr = blds.map(b => b.year).filter(Boolean);
    if (yr.length) d += T(`激光扫描时间：${Math.max(...yr)} 年，之后新建或拆掉的看不出来。`, `Laser scan (LiDAR) year: ${Math.max(...yr)}; anything built or demolished since then won't show. `);
    d += region === "QLD" ? T("（昆州政府 Buildings – Queensland series，激光扫描自动生成，CC BY 4.0）", "(Queensland Government Buildings – Queensland series, generated from LiDAR, CC BY 4.0)")
                          : T("（theLIST Building Footprints，CC BY 3.0 AU）", "(theLIST Building Footprints, CC BY 3.0 AU)");
    detail.push(d.trim());
  } else if (hasBld) {
    detail.push(blds === undefined ? T("房屋轮廓这次没查到（政府服务器没回应），稍后点「重新检查」。", "The building outlines couldn't be read this time (the government server didn't respond); try 'Check again' later.")
      : T("这块地上没查到房屋轮廓：可能是空地，或者这份数据还没有覆盖这里", "No building outline was found on this lot: it may be vacant, or the data doesn't cover this spot yet") +
        (region === "QLD" ? T("（昆州的只覆盖做过激光扫描的地区）。", " (Queensland's only covers areas that have been laser-scanned).") : T("。", ".")));
  } else {
    detail.push(T("这个州没有公开的逐栋房屋轮廓数据，看不到房屋占地。", "This state has no public building outline data, so the building footprint isn't shown."));
  }
  detail.push(noInternal);
  const line = text.join(" · ");
  return { level: "info", text: GEP.en ? line.charAt(0).toUpperCase() + line.slice(1) : line, detail: detail.join("\n"), links: [AREA_LINK],
           land: landM2 || null, official: !!land, footprint: blds && blds.length ? Math.round(blds.reduce((s, b) => s + b.inLot, 0)) : null,
           unitArea: units && units.mine ? Math.round(units.mine.m2) : null };
}

// 新州规划分区的中文名
const NSW_ZONE_CN = GEP.en ? {} : {   // 英文网页直接显示原来的英文名
  R1: "一般住宅区", R2: "低密度住宅区", R3: "中密度住宅区", R4: "高密度住宅区", R5: "大地块住宅区",
  RU1: "乡村（初级生产）", RU2: "乡村景观区", RU3: "林业区", RU4: "小型乡村地块", RU5: "村庄", RU6: "过渡区",
  E1: "本地中心区", E2: "商业中心区", E3: "生产性服务区", E4: "一般工业区", E5: "重工业区", MU1: "混合用途区",
  SP1: "特殊用途", SP2: "基础设施", SP3: "旅游区", SP4: "企业区", SP5: "大都市中心",
  RE1: "公共休闲用地", RE2: "私人休闲用地", C1: "国家公园和自然保护区", C2: "环境保护区", C3: "环境管理区", C4: "环境生活区",
  W1: "自然水道", W2: "休闲水道", W3: "工作水道", W4: "工作海滨", IN1: "一般工业区", IN2: "轻工业区", IN3: "重工业区", UL: "未划区土地"
};

// ---------- 维州的规划覆盖区 ----------
// 这个地址碰到的所有覆盖区（洪水、遗产、山火等几项检查共用，每个地址只查一次）
function vicOverlays(site) {
  if (!site._ov) Object.defineProperty(site, "_ov", { value: arcQuery(LYV.overlay, { ...siteGeom(site), outFields: "zone_code,zone_description" }) });
  return site._ov;
}
const ovCode = r => (String(r.zone_code || "").match(/^[A-Z]+/) || [""])[0];   // "HO1522" → "HO"，"LSIO1" → "LSIO"
// 维州 WFS：按位置查（遗产名录、EPA 环境审计、酸性土）。坐标顺序是"纬度 经度"
async function vicWfs(type, cql, props) {
  const u = `${VIC_GEO}/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=open-data-platform:${type}&outputFormat=application/json` +
    `&srsName=EPSG:4326&count=50&propertyName=${props}&CQL_FILTER=${encodeURIComponent(cql)}`;
  const res = await fetch(u);
  if (!res.ok) throw new Error(T("政府地图服务没有响应（", "The government map service did not respond (") + res.status + T("）", ")"));
  return ((await res.json()).features || []).map(f => f.properties || {});
}
const vicPointCql = ([x, y]) => `INTERSECTS(geom,POINT(${y} ${x}))`;
function vicBoxCql([x, y], m) {
  const dy = m / 111320, dx = m / (111320 * Math.cos(y * Math.PI / 180));
  const c = [[y - dy, x - dx], [y - dy, x + dx], [y + dy, x + dx], [y + dy, x - dx], [y - dy, x - dx]].map(p => p.join(" ")).join(",");
  return `INTERSECTS(geom,POLYGON((${c})))`;
}
const VIC_OVERLAY_CN = GEP.en ? { LSIO: "Land Subject to Inundation Overlay (LSIO)", SBO: "Special Building Overlay (SBO, stormwater flooding)", FO: "Floodway Overlay (FO)",
    RFO: "Rural Floodway Overlay (RFO)", EAO: "Environmental Audit Overlay (EAO)", PCLO: "Potentially Contaminated Land Overlay (PCLO)",
    AEO: "Airport Environs Overlay", MAEO: "Melbourne Airport Environs Overlay" } : {
  LSIO: "洪水淹没覆盖区（LSIO）", SBO: "暴雨积水覆盖区（SBO）", FO: "行洪覆盖区（FO）", RFO: "乡村行洪覆盖区（RFO）",
  EAO: "环境审计覆盖区（EAO）", PCLO: "潜在污染土地覆盖区（PCLO）", AEO: "机场周边覆盖区", MAEO: "墨尔本机场周边覆盖区"
};
// 规划检查里顺便列出的其他覆盖区
const VIC_PLAN_NOTE = GEP.en ? { NCO: "NCO Neighbourhood Character Overlay (new buildings and changes must suit the street's character)",
    DDO: "DDO Design and Development Overlay (may limit height and setbacks)", DPO: "DPO Development Plan Overlay", SLO: "SLO Significant Landscape Overlay",
    VPO: "VPO Vegetation Protection Overlay (removing trees needs a permit)", ESO: "ESO Environmental Significance Overlay (removing trees or building may need a permit)",
    DCPO: "DCPO Development Contributions Plan Overlay (development pays an infrastructure levy)", ICPO: "ICPO Infrastructure Contributions Plan Overlay",
    PO: "PO Parking Overlay", SCO: "SCO Specific Controls Overlay", BFO: "BFO Built Form Overlay",
    RO: "RO Restructure Overlay (lots may have to be combined before building)", SMO: "SMO Salinity Management Overlay", BAO: "BAO Buffer Area Overlay" } : {
  NCO: "NCO 社区特色覆盖区（新建、改建要符合街区特色）", DDO: "DDO 设计开发覆盖区（可能限高、退线）", DPO: "DPO 开发规划覆盖区",
  SLO: "SLO 重要景观覆盖区", VPO: "VPO 植被保护覆盖区（砍树要许可）", ESO: "ESO 环境保护覆盖区（砍树、建房可能要许可）",
  DCPO: "DCPO 开发费覆盖区（开发时要交基础设施费）", ICPO: "ICPO 基础设施费覆盖区", PO: "PO 停车覆盖区", SCO: "SCO 特别管控覆盖区",
  BFO: "BFO 建筑形态覆盖区", RO: "RO 地块重组覆盖区（地块可能要合并才能建）", SMO: "SMO 盐碱管理覆盖区", BAO: "BAO 缓冲区覆盖区"
};
const VIC_ZONE_CN = GEP.en ? { NRZ: "Neighbourhood Residential Zone", GRZ: "General Residential Zone", RGZ: "Residential Growth Zone", HCTZ: "Housing Choice and Transport Zone",
    MUZ: "Mixed Use Zone", TZ: "Township Zone", LDRZ: "Low Density Residential Zone", C1Z: "Commercial 1 Zone", C2Z: "Commercial 2 Zone", C3Z: "Commercial 3 Zone",
    IN1Z: "Industrial 1 Zone", IN2Z: "Industrial 2 Zone", IN3Z: "Industrial 3 Zone", FZ: "Farming Zone", GWZ: "Green Wedge Zone", GWAZ: "Green Wedge A Zone",
    RLZ: "Rural Living Zone", RCZ: "Rural Conservation Zone", RUZ: "Rural Zone", RAZ: "Rural Activity Zone", ERZ: "Environmental Rural Zone",
    UGZ: "Urban Growth Zone", ACZ: "Activity Centre Zone", CCZ: "Capital City Zone", CDZ: "Comprehensive Development Zone", DZ: "Docklands Zone",
    PDZ: "Priority Development Zone", PRZ: "Precinct Zone", SUZ: "Special Use Zone", URZ: "Urban Renewal Zone", UFZ: "Urban Floodway Zone", PZ: "Port Zone",
    PUZ: "Public Use Zone", PPRZ: "Public Park and Recreation Zone", PCRZ: "Public Conservation and Resource Zone", RDZ: "Road Zone", TRZ: "Transport Zone",
    CA: "Commonwealth land" } : {
  NRZ: "社区住宅区", GRZ: "一般住宅区", RGZ: "住宅增长区", HCTZ: "住房选择和交通区", MUZ: "混合用途区", TZ: "小镇区", LDRZ: "低密度住宅区",
  C1Z: "商业 1 区", C2Z: "商业 2 区", C3Z: "商业 3 区", IN1Z: "工业 1 区", IN2Z: "工业 2 区", IN3Z: "工业 3 区",
  FZ: "农业区", GWZ: "绿楔区", GWAZ: "绿楔 A 区", RLZ: "乡村生活区", RCZ: "乡村保护区", RUZ: "乡村区", RAZ: "乡村活动区", ERZ: "环境乡村区",
  UGZ: "城市增长区", ACZ: "活动中心区", CCZ: "首都城市区", CDZ: "综合开发区", DZ: "港区（Docklands）", PDZ: "优先开发区", PRZ: "片区规划区",
  SUZ: "特殊用途区", URZ: "城市再开发区", UFZ: "城市行洪区", PZ: "港口区", PUZ: "公共用途区", PPRZ: "公园和休闲区", PCRZ: "公共保护和资源区",
  RDZ: "道路区", TRZ: "交通区", CA: "联邦土地"
};
const VIC_ZONE_NOTE = GEP.en ? { NRZ: "The Neighbourhood Residential Zone has more limits: usually a 9 m height limit (2 storeys); subdivision and extensions depend on the schedule.",
    GRZ: "General Residential Zone: usually an 11 m height limit (3 storeys); houses, townhouses and dual-occupancy developments are common.",
    RGZ: "Residential Growth Zone: allows higher density (usually around 4 storeys), so apartments may be built nearby.",
    LDRZ: "Low Density Residential Zone: large lots; subdivision usually has a minimum lot size.",
    UFZ: "Urban Floodway Zone: where floodwater mainly flows; new homes are generally not allowed." } : {
  NRZ: "社区住宅区限制较多：一般限高 9 米（2 层），分割和加建要看 schedule。",
  GRZ: "一般住宅区：一般限高 11 米（3 层），常见独立屋和联排、双拼开发。",
  RGZ: "住宅增长区：允许更高密度（一般 4 层左右），附近可能会有公寓开发。",
  LDRZ: "低密度住宅区：地块大，分割一般有最小面积要求。",
  UFZ: "城市行洪区：洪水主要流经的地方，基本不能建新房。"
};

// ---------- 昆州的小工具 ----------
// 布里斯班的规划分区（查到 = 这里在布里斯班）。每个地址只查一次，几项检查共用
function qldZone(site) {
  if (!site._zone) Object.defineProperty(site, "_zone", { value: arcQuery(LYB.zoning, atPoint(site.pt, { outFields: "LVL1_ZONE,LVL2_ZONE,ZONE_PREC_DESC,NP" })) });
  return site._zone;
}
// 在不在布里斯班市：查到分区就是；查不到（道路、河流）再看地方政府边界
function qldInBrisbane(site) {
  if (!site._bne) Object.defineProperty(site, "_bne", { value: qldZone(site).then(z => z.length > 0 ||
    arcQuery(QADMIN + "/11", atPoint(site.pt, { outFields: "lga_code" })).then(r => r.some(x => String(x.lga_code) === "1000"))) });
  return site._bne;
}
// 只要数量
async function arcCount(layerUrl, where) {
  const u = new URL(`${layerUrl}/query`);
  u.searchParams.set("where", where); u.searchParams.set("returnCountOnly", "true"); u.searchParams.set("f", "json");
  const j = await fetch(u).then(r => r.json());
  return j.count || 0;
}
// 昆州山火易发区：只有地图图片，没有可以查询的服务。下载这个位置那一块图片，看颜色（深红 = 很高，红 = 高，橙 = 中等，斜线 = 缓冲区）
const BPA_COLORS = [[115, 0, 0, 3], [230, 0, 0, 2], [255, 170, 0, 1], [230, 76, 0, 0.5]];
async function qldBushfireAt([lon, lat]) {
  const z = 16, n = 2 ** z, lr = lat * Math.PI / 180;
  const xf = (lon + 180) / 360 * n, yf = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
  const x = Math.floor(xf), y = Math.floor(yf), px = Math.floor((xf - x) * 256), py = Math.floor((yf - y) * 256);
  const res = await fetch(`${LYQ.bpaTiles}/tile/${z}/${y}/${x}`);
  if (res.status === 404) return 0;   // 这一块没有图片 = 不在山火易发区
  if (!res.ok) throw new Error(T("山火图没有响应（", "The bushfire map did not respond (") + res.status + T("）", ")"));
  const img = await createImageBitmap(await res.blob());
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0);
  const x0 = Math.max(0, px - 4), y0 = Math.max(0, py - 4), w = Math.min(256, px + 5) - x0, h = Math.min(256, py + 5) - y0;
  const d = ctx.getImageData(x0, y0, w, h).data;   // 周围 9×9 像素（约 20 米）
  let worst = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 60) continue;
    const best = BPA_COLORS.map(([r, g, b, lv]) => [(d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2, lv]).sort((a, b) => a[0] - b[0])[0];
    if (best[0] < 3600) worst = Math.max(worst, best[1]);
  }
  return worst;
}
// 布里斯班洪水风险等级（Flood Awareness）
const QLD_RISK = GEP.en ? { "High": { s: 4, t: "High (could flood about once every 20 years, or more often)" }, "Medium": { s: 3, t: "Medium (about a 1-in-20 to 1-in-100-year flood)" },
    "Low": { s: 2, t: "Low (about a 1-in-100 to 1-in-500-year flood)" }, "Very Low": { s: 1, t: "Very low (rarer than a 1-in-500-year flood)" } } : {
  "High": { s: 4, t: "高（大约每 20 年就可能淹一次，或更常见）" }, "Medium": { s: 3, t: "中（大约 20–100 年一遇）" },
  "Low": { s: 2, t: "低（大约 100–500 年一遇）" }, "Very Low": { s: 1, t: "很低（比 500 年一遇还少见）" }
};
const QLD_SEQ_CN = GEP.en ? { "Urban Footprint": "Urban Footprint (urban development possible)", "Rural Living Area": "Rural Living Area",
    "Regional Landscape and Rural Production Area": "Regional Landscape and Rural Production Area (generally can't be subdivided for urban development)" } : {
  "Urban Footprint": "城市范围（Urban Footprint，可以做城市开发）", "Rural Living Area": "乡村生活区",
  "Regional Landscape and Rural Production Area": "区域景观和乡村生产区（基本不能分割做城市开发）"
};
// 布里斯班规划分区的中文名（按开头的词判断）
const QLD_ZONE_CN = GEP.en ? [] : [   // 英文网页直接显示原来的英文名
  [/^Low density residential/, "低密度住宅区"], [/^Low-medium density residential \(2 storey/, "中低密度住宅区（2 层）"],
  [/^Low-medium density residential \(2 or 3 storey/, "中低密度住宅区（2–3 层）"], [/^Low-medium density residential/, "中低密度住宅区"],
  [/^Medium density residential/, "中密度住宅区"], [/^High density residential \(Up to (\d+)/, "高密度住宅区（最高 $1 层）"],
  [/^Character residential \(Infill/, "风貌住宅区（填充式住房）"], [/^Character residential/, "风貌住宅区"],
  [/^Rural residential/, "乡村住宅区"], [/^Rural/, "乡村"], [/^Emerging community/, "待开发社区"], [/^Mixed use/, "混合用途区"],
  [/^Neighbourhood centre/, "社区中心区"], [/^District centre/, "区域中心区"], [/^Major centre/, "主要中心区"], [/^Principal centre/, "市中心区"],
  [/^Open space/, "公园绿地"], [/^Sport and recreation/, "运动休闲用地"], [/^Conservation/, "保护区"], [/^Low impact industry/, "低影响工业区"],
  [/^Industry|^General industry|^Special industry|^Extractive/, "工业区"], [/^Community facilities/, "社区设施用地"], [/^Special purpose/, "特殊用途区"],
  [/^Tourist accommodation/, "旅游住宿区"], [/^Specialised centre/, "专门中心区"], [/^Industry investigation/, "工业研究区"]
];
const qldZoneCn = z => { for (const [re, cn] of QLD_ZONE_CN) { const m = z.match(re); if (m) return cn.replace("$1", m[1] || ""); } return null; };

// ---------- 南澳的小工具 ----------
const SA_OVL_CN = GEP.en ? { BH: "Hazards (Bushfire – High Risk)", BM: "Hazards (Bushfire – Medium Risk)", BG: "Hazards (Bushfire – General Risk)",
    BU: "Hazards (Bushfire – Urban Interface)", BR: "Hazards (Bushfire – Regional)", BO: "Hazards (Bushfire – Outback)", AS: "Hazards (Acid Sulfate Soils)",
    SHP: "State Heritage Place", SHA: "State Heritage Area", LHP: "Local Heritage Place", HA: "Historic Area", CA: "Character Area",
    CPD: "Character Preservation District", ANEF: "Aircraft Noise Exposure", FRW: "Future Road Widening (state roads)", FLRW: "Future Local Road Widening",
    CF: "Coastal Flooding", COA: "Coastal Areas" } : { BH: "山火高风险区", BM: "山火中风险区", BG: "山火一般风险区", BU: "城市边缘山火区", BR: "乡村山火区", BO: "内陆山火区",
  AS: "酸性硫酸盐土区", SHP: "州遗产名录", SHA: "州遗产区", LHP: "本地遗产名录", HA: "历史保护区（Historic Area）", CA: "风貌区（Character Area）",
  CPD: "风貌保护区（Character Preservation District）", ANEF: "机场噪音区", FRW: "道路拓宽（州主要道路）", FLRW: "道路拓宽（本地道路）",
  CF: "海岸洪水区", COA: "海岸区" };
// 覆盖区切块（跟学区一样按需要下载）
const OVL_TILES = {}, OVL_LOADING = {};
function ovlTile(t) {
  const key = R().dir + "overlays/" + t[4];
  if (!OVL_LOADING[key]) OVL_LOADING[key] = fetch(key + "?v=" + encodeURIComponent(OVL_INDEX.updated || ""))
    .then(r => r.ok ? r.json() : { f: [] }).catch(() => ({ f: [] })).then(j => (OVL_TILES[key] = j));
  return OVL_LOADING[key];
}
// 这个地址在哪些覆盖区里：[{ code: "BH", value, id }]。每个地址只算一次，几项检查共用
function saOverlays(site) {
  if (!site._sov) Object.defineProperty(site, "_sov", { value: (async () => {
    if (!OVL_INDEX) throw new Error(T("规划覆盖区数据没有加载到", "The planning overlay data didn't load"));
    const [x, y] = site.pt;
    const t = OVL_INDEX.tiles.find(b => x >= b[0] && x < b[2] && y >= b[1] && y < b[3]);
    if (!t) return [];
    const tile = await ovlTile(t);
    const inside = rings => rings.reduce((acc, r) => pointInRing(site.pt, r) ? !acc : acc, false);
    return tile.f.filter(f => inside(f[3])).map(([code, value, id]) => ({ code, value, id }));
  })() });
  return site._sov;
}
const SA_ZONE_CN = GEP.en ? [] : [   // 英文网页直接显示原来的英文名
  [/^Established Neighbourhood/, "已建成社区区"], [/^General Neighbourhood/, "一般社区区"], [/^Suburban Neighbourhood/, "郊区社区区"],
  [/^Housing Diversity Neighbourhood/, "住房多样化社区区"], [/^Urban Renewal Neighbourhood/, "城市更新社区区"], [/^Master Planned Neighbourhood/, "规划新社区区"],
  [/^Master Planned Township/, "规划新镇区"], [/^Hills Neighbourhood/, "山区社区区"], [/^Waterfront Neighbourhood/, "水边社区区"],
  [/^Residential Neighbourhood/, "住宅社区区"], [/^Rural Living/, "乡村生活区"], [/^Rural Neighbourhood/, "乡村社区区"], [/^Rural Settlement/, "乡村聚居区"],
  [/^Rural Horticulture/, "乡村园艺区"], [/^Rural/, "乡村区"], [/^Township Main Street/, "小镇主街区"], [/^Township Activity Centre/, "小镇活动中心区"],
  [/^Township/, "小镇区"], [/^Suburban Main Street/, "郊区主街区"], [/^Suburban Activity Centre/, "郊区活动中心区"], [/^Urban Activity Centre/, "城市活动中心区"],
  [/^Urban Corridor/, "城市走廊区"], [/^Business Neighbourhood/, "商业社区区"], [/^Suburban Business/, "郊区商业区"], [/^Strategic Employment/, "战略就业区"],
  [/^Employment/, "就业区"], [/^Capital City/, "首都中心区"], [/^City Living/, "城市居住区"], [/^City Main Street/, "城市主街区"],
  [/^Community Facilities/, "社区设施区"], [/^Open Space/, "公共绿地"], [/^Recreation/, "休闲区"], [/^Conservation/, "保护区"], [/^Infrastructure/, "基础设施区"],
  [/^Deferred Urban/, "待开发城市区"], [/^Productive Rural Landscape/, "乡村生产景观区"], [/^Peri-urban/, "城郊区"], [/^Tourism Development/, "旅游开发区"]
];
const saZoneCn = z => (SA_ZONE_CN.find(([re]) => re.test(z)) || [])[1] || null;
const SA_ZONE_NOTE = GEP.en ? { "Established Neighbourhood": "Established Neighbourhood: keeps the street's existing character (lot sizes, building styles); subdivision and new buildings must fit in with their surroundings.",
    "General Neighbourhood": "General Neighbourhood: allows smaller lots and a mix of housing (townhouses, semi-detached), so new development may happen nearby.",
    "Suburban Neighbourhood": "Suburban Neighbourhood: mainly detached houses on larger lots.",
    "Housing Diversity Neighbourhood": "Housing Diversity Neighbourhood: townhouses and small apartment buildings are allowed, so higher-density development may happen nearby.",
    "Hills Neighbourhood": "Hills Neighbourhood: larger lots; watch for bushfire risk and slope." } : {
  "Established Neighbourhood": "已建成社区：要保持街区原有的特色（地块大小、建筑风格），分割和新建要跟周围一致。",
  "General Neighbourhood": "一般社区：允许较小的地块和多种住房（联排、双拼），附近可能有新开发。",
  "Suburban Neighbourhood": "郊区社区：以独立屋为主，地块较大。",
  "Housing Diversity Neighbourhood": "住房多样化社区：可以建联排、小型公寓等，附近可能有较高密度的开发。",
  "Hills Neighbourhood": "山区社区：地块较大，要注意山火和坡度。"
};
// 南澳地址库（SAGAF）：找地址、地图上点的位置。南澳没有公开的地块边界，所以每条地址只有一个点（_pt）
async function saGeocode(path, params) {
  const u = new URL(`${LYS.geocoder}/${path}`);
  for (const [k, v] of Object.entries({ outSR: 4326, f: "json", ...params })) u.searchParams.set(k, v);
  const j = await fetch(u).then(r => r.json());
  if (j.error) throw new Error(j.error.message || T("查询出错", "Query failed"));
  return j;
}
function saRow(c) {
  const a = c.attributes, type = String(a.StreetType || "").toUpperCase(), num = String(a.HouseNumber || "");
  const m = num.match(/^(\d+[A-Z]?)(?:-(\d+[A-Z]?))?$/);
  return { land_id: "sa:" + [num, a.StreetName, a.StreetType, a.Locality].join(" ").toUpperCase(), road_number_1: m ? m[1] : num, road_number_2: (m && m[2]) || null,
           lot_number: null, road_name: String(a.StreetName || "").toUpperCase(), road_type: STREET_TYPES[type] || type || null, road_suffix: a.StreetDir || null,
           locality: String(a.Locality || "").toUpperCase(), postcode: a.Postcode || null, unit: a.UnitNumber || null, _geom: null, _pt: [c.location.x, c.location.y] };
}
// 找地址：同一个门牌的单位合成一条，记下有几个单位（用来判断是不是 strata）
async function findAddressSA(p) {
  const street = `${p.street} ${p.type ? (STREET_FULL[p.type] || p.type) : ""}`.trim();
  const j = await saGeocode("findAddressCandidates", { SingleLine: `${p.num ? p.num + " " : ""}${street} ${p.suburb}`, outFields: "*", maxLocations: 50 });
  const rows = (j.candidates || []).filter(c => c.attributes && c.attributes.Addr_type === "Address" && c.attributes.HouseNumber &&
                                             String(c.attributes.Locality).toUpperCase() === p.suburb).map(saRow);
  const groups = new Map();
  for (const r of rows) {
    const key = [r.road_number_1, r.road_number_2, r.road_name, r.road_type].join("|");
    const g = groups.get(key) || { base: null, units: [] };
    if (r.unit) g.units.push(r); else g.base = g.base || r;
    groups.set(key, g);
  }
  return [...groups.values()].map(g => {
    const units = new Set(g.units.map(r => r.unit)).size;
    const hit = p.unit && g.units.find(r => r.unit === p.unit);
    // 地址库只列出一部分单位，所以不记单位数，只记"有单位地址"（strataLots = 1）
    if (hit) return { ...hit, strataLots: 1 };
    return { ...(g.base || g.units[0]), unit: null, strataLots: units ? 1 : null };
  });
}

// ---------- 塔州（theLIST） ----------
// 规划分区和覆盖区：每个地址只查一次，几项检查共用。28 个市政府用全州统一的 Tasmanian Planning Scheme；Kingborough 还在用临时规划（Interim Planning Scheme）
function tasPlan(site) {
  if (!site._tp) Object.defineProperty(site, "_tp", { value: (async () => {
    const g = siteGeom(site), P = LYT.planning;
    const [zone, code, gen] = await Promise.all([
      arcQuery(`${P}/13`, atPoint(site.pt, { outFields: "ZONE,LPS" })),
      arcQuery(`${P}/14`, { ...g, outFields: "CODE_NO,CODE,OV_NAME" }),
      arcQuery(`${P}/15`, { ...g, outFields: "OV_TYPE,OV_NAME,OV_CAT" })]);
    let kz = [], ko = [];
    if (!zone.length) [kz, ko] = await Promise.all([arcQuery(`${P}/4`, atPoint(site.pt, { outFields: "ZONE" })), arcQuery(`${P}/3`, { ...g, outFields: "O_CODE,O_NAME" })]);
    return { zone, code, gen, kz, ko };
  })() });
  return site._tp;
}
const tasCode = (tp, no) => tp.code.filter(r => +r.CODE_NO === no);   // 规划覆盖区（code overlay）：按编号
const tasKbo = (tp, code) => tp.ko.filter(r => r.O_CODE === code);    // Kingborough 临时规划的覆盖区
// SES 全州洪水图（Tasmanian Strategic Flood Map）是栅格图，只能按点查。地块取几个点（中间，再往四边各取一个），取最深的
async function tasFloodMap(site) {
  const pts = [site.pt];
  if (site.ring) {
    const xs = site.ring.map(p => p[0]), ys = site.ring.map(p => p[1]);
    const far = [xs.indexOf(Math.min(...xs)), xs.indexOf(Math.max(...xs)), ys.indexOf(Math.min(...ys)), ys.indexOf(Math.max(...ys))].map(i => site.ring[i]);
    for (const v of far) {
      const q = [site.pt[0] + (v[0] - site.pt[0]) * 0.6, site.pt[1] + (v[1] - site.pt[1]) * 0.6];
      if (pointInRing(q, site.ring)) pts.push(q);
    }
  }
  const one = async ([x, y]) => {
    const u = new URL(`${LYT.flood}/identify`);
    const q = { f: "json", geometry: `${x},${y}`, geometryType: "esriGeometryPoint", sr: 4326, layers: "all:2,3,12,13,22,23,10,11", tolerance: 0,
                mapExtent: [x - 0.005, y - 0.005, x + 0.005, y + 0.005].join(","), imageDisplay: "400,400,96", returnGeometry: false };
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const res = await fetch(u);
    if (!res.ok) throw new Error(T("洪水图服务没有响应（", "The flood map service did not respond (") + res.status + T("）", ")"));
    const j = await res.json();
    if (j.error) throw new Error(j.error.message || T("查询出错", "Query failed"));
    const val = id => { const r = (j.results || []).find(r => r.layerId === id); const v = r ? parseFloat(r.attributes["Pixel Value"]) : NaN; return isFinite(v) ? v : 0; };
    return { d2: Math.max(val(2), val(3)), d1: Math.max(val(12), val(13)), d05: Math.max(val(22), val(23)), h: Math.max(val(10), val(11)), over: val(13) > val(12) };
  };
  const all = await Promise.all(pts.map(one));
  const top = k => Math.max(...all.map(a => a[k]));
  return { d2: top("d2"), d1: top("d1"), d05: top("d05"), h: Math.round(top("h")), over: all.some(a => a.over && a.d1 > 0) };
}
// 塔州地址库的一条 → 换成跟西澳一样的字段（地址库里街道类型是全称，例如 ROAD）
function tasRow(a, geom) {
  const n1 = a.ST_NO_FROM ? `${a.ST_NO_FROM}${a.NO1_SUFFIX || ""}` : null, n2 = a.ST_NO_TO ? `${a.ST_NO_TO}${a.NO2_SUFFIX || ""}` : null;
  const type = String(a.ST_TYPE || "").toUpperCase();
  return { land_id: "tas:" + a.PID, road_number_1: n1, road_number_2: n2, lot_number: null, road_name: String(a.STREET || "").toUpperCase(),
           road_type: STREET_TYPES[type] || type || null, road_suffix: a.ST_SUFFIX || null, locality: String(a.LOCALITY || "").toUpperCase(),
           postcode: a.POSTCODE ? String(a.POSTCODE).padStart(4, "0") : null, unit: a.UNIT_NUMB ? String(a.UNIT_NUMB) : null, _geom: geom };
}
// 一个门牌对应的土地：按产权编号（PID）找地块。是 strata 的单位就用整个 strata 的土地（body corporate 公共部分），并数一共有几个单位
async function tasLand(pid, pt) {
  const F = { outFields: "VOLUME,FOLIO,PID,TENURE_TY", returnGeometry: true, outSR: 4326 };
  let parcels = pid ? await arcQuery(LYT.parcel, { where: `PID=${+pid}`, ...F }) : [];
  if (!parcels.length && pt) {
    // 没有自己地块的门牌（例如一块地上分成几户的老房子）：用地址点所在的地块
    const here = await arcQuery(LYT.parcel, atPoint(pt, F));
    parcels = here.filter(r => !TAS_STRATA.test(r.TENURE_TY) || r.TENURE_TY === "Body Corporate");
    if (!parcels.length) parcels = here;
  }
  parcels = parcels.filter(r => r._geom && r._geom.rings);
  if (!parcels.length) return null;
  const sp = parcels.find(r => TAS_STRATA.test(r.TENURE_TY));
  if (sp) {
    const vol = String(sp.VOLUME || "").trim();   // VOLUME 是文字（strata plan 编号）
    const [base, lots] = await Promise.all([
      arcQuery(LYT.parcel, { where: `VOLUME='${sq(vol)}' AND TENURE_TY='Body Corporate'`, outFields: "VOLUME", returnGeometry: true, outSR: 4326 }),
      arcCount(LYT.parcel, `VOLUME='${sq(vol)}' AND FOLIO>0 AND TENURE_TY IN ('Vertical Strata','Horizontal Strata')`)]);
    const rings = base.filter(r => r._geom && r._geom.rings).flatMap(r => r._geom.rings);
    return { key: "sp" + vol, geom: { rings: rings.length ? rings : parcels.flatMap(r => r._geom.rings) }, lots };
  }
  return { key: String(parcels[0].PID || `${parcels[0].VOLUME}/${parcels[0].FOLIO}`), geom: { rings: parcels.flatMap(r => r._geom.rings) }, lots: 0 };
}
// 塔州找地址：先在地址库里按街道查，挑出最接近的几个，再找它们的地块
async function findAddressTAS(p) {
  const q = where => arcQuery(LYT.address, { where, outFields: TAS_ADDR_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 2000 });
  const base = `LOCALITY='${sq(p.suburb)}'`;
  let addrs = await q(`${base} AND STREET='${sq(p.street)}'`);
  if (!addrs.length) addrs = await q(`${base} AND STREET LIKE '${sq(p.street.slice(0, Math.max(3, p.street.length - 2)))}%'`);
  const n = p.num ? parseInt(p.num, 10) : null;
  // 同一个门牌的单位合成一条（除非指定了单位号）
  const groups = new Map();
  for (const a of addrs) {
    if (!a.ST_NO_FROM || !a._geom) continue;
    const r = tasRow(a, null);
    if (p.unit && r.unit && r.unit !== p.unit) continue;
    const key = [r.road_number_1, r.road_number_2, r.road_name, r.road_type, p.unit ? r.unit : ""].join("|");
    const g = groups.get(key);
    if (!g) groups.set(key, { row: p.unit ? r : { ...r, unit: null }, pt: [a._geom.x, a._geom.y], pid: a.PID });
    else if (!r.unit && !/Parent/i.test(a.GEO_TYPE || "")) { g.pid = a.PID; g.pt = [a._geom.x, a._geom.y]; }   // 整栋楼 / 整块地那一条优先
  }
  const score = g => (p.num && String(g.row.road_number_1) === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.row.road_number_1, 10) || 9999) - n));
  const top = [...groups.values()].sort((a, b) => score(a) - score(b)).slice(0, 8);
  const out = await Promise.all(top.map(async g => {
    const land = await tasLand(g.pid, g.pt);
    if (!land) return null;
    return { ...g.row, land_id: "tas:" + land.key, _geom: land.geom, strataLots: land.lots > 1 ? land.lots : null };
  }));
  // 同一块地、显示出来一样的只留一条
  const shown = r => r.land_id + "|" + formatAddress(r, p.unit);
  return out.filter((r, i, a) => r && a.findIndex(x => x && shown(x) === shown(r)) === i);
}
// 塔州学校：网页直接查 theLIST（公立学校、天主教学校、独立学校的位置），不转存。College 是 11–12 年级，不算"最近的中学"
const TAS_SCHOOL_KIND = { "Primary School": ["P", "Kindergarten to Year 6"], "High School": ["S", "Year 7 to Year 10"], "District School": ["K12", null], "College": ["C", "Year 11 to Year 12"] };
async function loadSchoolsTAS() {
  const q = (l, f) => arcQuery(`${LYT.schools}/${l}`, { where: "1=1", outFields: f, returnGeometry: true, outSR: 4326, resultRecordCount: 2000 });
  const [gov, cath, ind] = await Promise.all([q(5, "SITE_NAME,SUBURB,TYPE"), q(10, "SITE_NAME,SUBURB"), q(11, "SITE_NAME,SUBURB")]);
  const ok = r => r._geom && r._geom.x != null && r.SITE_NAME && !/Sports Ground/i.test(r.SITE_NAME);
  // 公立学校的名字是全大写（"SANDY BAY INFANT SCHOOL"）：换成一般写法，缩写（JRLF 等）保持大写
  const nice = n => { const t = String(n).trim().replace(/\s+/g, " "); return t !== t.toUpperCase() ? t
    : titleCase(t).replace(/'S\b/g, "'s").replace(/\b(Jrlf|Utas|Imas|Ttc)\b/g, w => w.toUpperCase()).replace(/\bInc\b\.?/g, "incl."); };
  const schools = gov.filter(ok).map(r => {
    // 大学楼里的教学点（Taroona High 在 UTAS IMAS 大楼的项目）不算一般的学区学校
    const [k, y0] = /UTAS IMAS/i.test(r.SITE_NAME) ? ["X", null] : TAS_SCHOOL_KIND[r.TYPE] || ["X", null];
    const y = k === "P" && /Infant/i.test(r.SITE_NAME) ? "Kindergarten to Year 2" : y0;   // infant school 只到 2 年级
    return { c: "g:" + String(r.SITE_NAME).trim(), n: nice(r.SITE_NAME), t: r.SUBURB, g: 1, k, ...(y ? { y } : {}), lon: r._geom.x, lat: r._geom.y };
  });
  for (const r of [...cath, ...ind].filter(ok)) schools.push({ c: "n:" + String(r.SITE_NAME).trim(), n: nice(r.SITE_NAME), t: r.SUBURB, g: 0, k: "", lon: r._geom.x, lat: r._geom.y });
  if (!schools.length) throw new Error(T("没有学校数据", "No school data"));
  return { schools };
}
// 规划分区的中文名（英文网页直接显示原来的英文名）
const TAS_ZONE_CN = GEP.en ? {} : {
  "General Residential": "一般住宅区", "Inner Residential": "内城住宅区", "Low Density Residential": "低密度住宅区", "Rural Living": "乡村生活区",
  "Environmental Living": "环境生活区", "Village": "村镇区", "Urban Mixed Use": "城市混合用途区", "Local Business": "本地商业区", "General Business": "一般商业区",
  "Central Business": "中心商业区", "Commercial": "商业区", "Light Industrial": "轻工业区", "General Industrial": "一般工业区", "Rural": "乡村区",
  "Rural Resource": "乡村资源区", "Agriculture": "农业区", "Landscape Conservation": "景观保护区", "Environmental Management": "环境管理区",
  "Major Tourism": "大型旅游区", "Port and Marine": "港口和海事区", "Utilities": "公用设施区", "Community Purpose": "社区用途区",
  "Recreation": "休闲区", "Open Space": "公共绿地", "Future Urban": "未来城市区", "Particular Purpose": "特殊用途区"
};
const TAS_ZONE_NOTE = GEP.en ? {
  "General Residential": "General Residential: the main suburban zone; besides houses, townhouses and units are allowed, so new development may happen nearby. ",
  "Inner Residential": "Inner Residential: higher-density housing near town and city centres; apartments and townhouses are allowed. ",
  "Low Density Residential": "Low Density Residential: larger lots, mainly detached houses; subdivision is limited. ",
  "Rural Living": "Rural Living: large residential lots in a rural setting; check the water supply, wastewater (septic system) and bushfire risk. ",
  "Village": "Village: small settlements with a mix of homes and local services. "
} : {
  "General Residential": "一般住宅区：最常见的郊区住宅区，除了独立屋也可以建联排和单元，附近可能有新开发。",
  "Inner Residential": "内城住宅区：靠近市镇中心的较高密度住宅区，可以建公寓和联排。",
  "Low Density Residential": "低密度住宅区：地块较大，以独立屋为主，分割地块有限制。",
  "Rural Living": "乡村生活区：乡村环境里的大地块住宅，要注意供水、污水（化粪池）和山火风险。",
  "Village": "村镇区：小镇聚居区，住宅和本地商店混合。"
};
const tasZoneName = z => String(z || "").replace(/^\d+(\.\d+)?\s+/, "").trim();   // Kingborough 临时规划的分区写成 "10.0 General Residential"
const TAS_HERITAGE_CN = GEP.en ? {} : { "Local heritage place": "本地遗产名录", "Local heritage precinct": "本地遗产区", "Local historic landscape precinct": "历史景观区",
  "Place or precinct of archaeological potential": "考古潜力区", "Significant trees": "重要树木", "Heritage Precinct": "遗产区（Kingborough）" };
const TAS_COAST_CN = GEP.en ? {} : { "High coastal erosion hazard band": "海岸侵蚀高危险区", "Medium coastal erosion hazard band": "海岸侵蚀中危险区",
  "Low coastal erosion hazard band": "海岸侵蚀低危险区", "Coastal erosion investigation area": "海岸侵蚀待调查区", "High coastal inundation hazard band": "海水淹没高危险区",
  "Medium coastal inundation hazard band": "海水淹没中危险区", "Low coastal inundation hazard band": "海水淹没低危险区", "Coastal inundation investigation area": "海水淹没待调查区",
  "Coastal erosion hazard area": "海岸侵蚀危险区（Kingborough）", "Coastal inundation hazard area": "海水淹没危险区（Kingborough）" };
const tasCn = (table, name) => table[name] || (GEP.en ? name.charAt(0).toLowerCase() + name.slice(1) : name);

// ---------- 犯罪率 ----------
const crimeClass = idx => CRIME_CLASSES.find(c => idx <= c.max);
const crimeName = cls => GEP.en ? cls.rel + " the " + R().avgName : cls.rel + R().avgName;
const vsAvg = r => Math.abs(r - 1) < 0.005 ? "持平" : (r > 1 ? "高 " : "低 ") + Math.round(Math.abs(r - 1) * 100) + "%";
// 英文："4% below"、"level with"；跟前 12 个月比："12% higher than"
const vsAvgEn = r => Math.abs(r - 1) < 0.005 ? "level with" : Math.round(Math.abs(r - 1) * 100) + "% " + (r > 1 ? "above" : "below");
const changeEn = r => Math.abs(r - 1) < 0.005 ? "about the same as" : Math.round(Math.abs(r - 1) * 100) + "% " + (r > 1 ? "higher than" : "lower than");
// 犯罪类别的英文（数据文件里是中文名）
const CRIME_EN = { "全部罪案": "All offences", "全部罪案（人身和财产）": "All offences (person and property)", "入室盗窃": "Home burglary", "偷车": "Car theft",
  "车内财物被偷": "Theft from cars", "财物损坏": "Property damage", "人身攻击（非家庭）": "Assault (non-family)", "人身攻击": "Assault",
  "家庭暴力": "Family violence", "违反家暴保护令": "Breaches of DV orders", "抢劫": "Robbery", "毒品": "Drug offences" };
const CRIME_KEYS = ["total", "burglary_dwelling", "stealing_mv", "stealing_from_mv", "property_damage", "assault", "family_violence", "robbery", "drugs"];
const crimeCheck = c => {
  const by = REGIONS[c.region || state.region].crimeBy;
  return by === "none" ? crimeCheckNone(c) : by === "suburb" ? crimeCheckSuburb(c) : crimeCheckWA(c.pt, c.suburb);
};
// 塔州：警察局只公布全州的年度统计，没有按区的数字
function crimeCheckNone(c) {
  return { level: "info", text: T("塔州警察局没有公布按区的犯罪数据", "Tasmania Police don't publish crime figures by suburb"),
    detail: T("塔州警察局只公布全州的年度犯罪统计，没有按区（suburb）的数字，所以本页不能比较区域。可以问当地人、看社区 Facebook 群，或者白天和晚上各去看一次。",
              "Tasmania Police only publish yearly statewide crime statistics, with no figures by suburb, so this page can't compare areas. Ask locals, check community Facebook groups, or visit the street in the day and at night."),
    links: [REGIONS[c.region || state.region].crimeLink] };
}

// 西澳：按警区。这个位置属于哪个警区：先看落在哪个警区边界里，查不到再按区名查
function districtAt(pt, suburb) {
  if (pt && POLICE_GEO) for (const f of POLICE_GEO.features) {
    if (f.geometry.coordinates.some(poly => pointInRing(pt, poly[0]) && !poly.slice(1).some(hole => pointInRing(pt, hole)))) return f.properties.district;
  }
  const s = POLICE && suburb && POLICE.suburbs[String(suburb).toUpperCase()];
  return (s && s.d) || null;
}
// 跟平均比的综合指数：全部罪案和入室盗窃两项各占一半（1 = 跟平均一样）
const crimeIndexOf = (rate, avg) => (rate.total / avg.total + rate.burglary_dwelling / avg.burglary_dwelling) / 2;
const crimeIndex = d => crimeIndexOf(d.rate, CRIME.metro.rate);
const CRIME_LINK = { t: T("西澳警察局犯罪统计", "WA Police crime statistics"), u: "https://www.wa.gov.au/organisation/western-australia-police-force/crime-statistics" };
function crimeCheckWA(pt, suburb) {
  if (!CRIME) return { level: "err", text: T("犯罪统计没有加载到", "The crime statistics didn't load") };
  const name = districtAt(pt, suburb), d = name && CRIME.districts[name];
  if (!d || !d.rate) return { level: "info", text: T("这里查不到所属警区", "Couldn't find the police district for this spot") };
  const m = CRIME.metro, idx = crimeIndex(d), cls = crimeClass(idx);
  const one = k => T(`${CRIME.categories[k]} ${d.rate[k]}（${m.rate[k]}）`, `${CRIME.categories[k]} ${d.rate[k]} (${m.rate[k]})`);
  const change = d.prev12.total ? d.last12.total / d.prev12.total : 1;
  return {
    level: cls.level, flag: idx, district: d.label + T(" 警区", " police district"),
    text: T(`${d.label} 警区：${crimeName(cls)}`, `${d.label} police district: ${crimeName(cls)}`),
    detail: T(`全部罪案比珀斯平均${vsAvg(d.rate.total / m.rate.total)}，入室盗窃${vsAvg(d.rate.burglary_dwelling / m.rate.burglary_dwelling)}。警方只公布到警区，同一警区里不同街区差别可能很大。`, `All offences: ${vsAvgEn(d.rate.total / m.rate.total)} the Perth average; home burglary: ${vsAvgEn(d.rate.burglary_dwelling / m.rate.burglary_dwelling)}. The police only publish figures by district, and streets within one district can differ a lot.`),
    more: GEP.en
      ? `Offences per 1,000 residents, ${GEP.fmt.month(CRIME.period.from)} to ${GEP.fmt.month(CRIME.period.to)} (Perth average in brackets): ` + CRIME_KEYS.map(one).join("; ") +
        `.\nAll offences: ${changeEn(change)} the previous 12 months. Population is based on the ABS ${CRIME.population_year} estimate. Offences at shopping centres and in the city centre count towards the district they happen in.`
      : `${CRIME.period.from} 至 ${CRIME.period.to} 每 1,000 居民的罪案数（括号里是珀斯平均）：` + CRIME_KEYS.map(one).join(T("；", "; ")) +
      `。\n全部罪案比前 12 个月${vsAvg(change).replace("高", "多").replace("低", "少")}。人口按澳洲统计局 ${CRIME.population_year} 年估计。商场、市中心的罪案也算在所在警区里。`,
    links: [CRIME_LINK]
  };
}

// 新州：按区（suburb）。同名的区用邮编区分
function crimeRowSuburb(suburb, postcode) {
  if (!CRIME || !suburb) return null;
  const name = String(suburb).toUpperCase();
  if (postcode && CRIME.suburbs[`${name}|${postcode}`]) return CRIME.suburbs[`${name}|${postcode}`];
  const rows = Object.keys(CRIME.suburbs).filter(k => k.startsWith(name + "|")).map(k => CRIME.suburbs[k]);
  return rows.length && rows.every(r => r.k === rows[0].k) ? rows[0] : null;
}
function crimeRates(r) {
  const rate = {};
  CRIME.keys.forEach((k, i) => { rate[k] = r.pop && r.c[i] != null ? r.c[i] * 1000 / r.pop : null; });
  return rate;
}
function crimeCheckSuburb(c) {
  if (!CRIME) return { level: "err", text: T("犯罪统计没有加载到", "The crime statistics didn't load") };
  const r = crimeRowSuburb(c.suburb, c.postcode);
  const place = titleCase(c.suburb || "");
  if (!r) return { level: "info", text: T(`查不到 ${place} 的犯罪统计`, `No crime statistics found for ${place}`), links: [R().crimeLink] };
  if (!r.pop) return { level: "info", text: T(`${place} 最近 12 个月有 ${r.c[0]} 起罪案（没有人口数，算不出比率）`, `${place}: ${r.c[0]} offences in the last 12 months (no population figure, so no rate)`), links: [R().crimeLink] };
  const rate = crimeRates(r), avg = CRIME.state.rate, idx = crimeIndexOf(rate, avg), cls = crimeClass(idx);
  const div = CRIME.unit === "division";   // 昆州：警察局只公布到警务分区（一个分区包括附近几个区）
  const small = !div && r.pop < CRIME.small_population;
  const f2 = v => v == null ? "—" : v.toFixed(v < 10 ? 2 : 1);
  const one = k => T(`${CRIME.categories[k]} ${f2(rate[k])}（${f2(avg[k])}）`, `${CRIME.categories[k]} ${f2(rate[k])} (${f2(avg[k])})`);
  const change = r.p ? r.c[0] / r.p : null;   // 没有前 12 个月的数字时不比较
  const area = div ? T(`${r.k} 警务分区`, `${r.k} police division`) : place;
  return {
    level: small ? "info" : cls.level, flag: small ? null : idx, district: area,
    text: T(`${area}：`, `${area}: `) + crimeName(cls) + (small ? T("（人口很少，仅供参考）", " (very few residents; a guide only)") : ""),
    detail: GEP.en
      ? `All offences: ${vsAvgEn(rate.total / avg.total)} the ${R().avgName}; home burglary: ${vsAvgEn(rate.burglary_dwelling / avg.burglary_dwelling)}. ` +
        (div ? `${place} is in the ${r.k} police division; police only publish figures by division (which covers several nearby suburbs), so streets within one division can differ a lot. Offences are counted where they happen, so divisions with shopping centres show higher rates.`
             : "These are figures for the whole suburb (by where offences happen): suburbs with shopping centres, train stations or hospitals show higher rates.") +
        (small ? ` This suburb has only about ${r.pop} residents, so a few offences change the rate a lot.` : "")
      : `全部罪案比${R().avgName}${vsAvg(rate.total / avg.total)}，入室盗窃${vsAvg(rate.burglary_dwelling / avg.burglary_dwelling)}。` +
            (div ? `${place} 属于 ${r.k} 警务分区，警察局只公布到分区（包括附近几个区），同一分区里不同街区差别可能很大。按案发地点统计，有商业中心的分区会偏高。`
                 : "这是整个区的数字（按案发地点）：有商业中心、火车站、医院的区会偏高。") + (small ? `这个区只有约 ${r.pop} 人，几起案件就会让比率变化很大。` : ""),
    more: GEP.en
      ? `Offences per 1,000 residents, ${GEP.fmt.month(CRIME.period.from)} to ${GEP.fmt.month(CRIME.period.to)} (${R().avgName} in brackets): ` + CRIME_KEYS.filter(k => CRIME.categories[k]).map(one).join("; ") + "." +
        (change == null ? "" : `\nAll offences: ${changeEn(change)} the previous 12 months.`) +
        (CRIME.scope === "person_property" ? " SA's public data only covers offences against the person and property (no drug or public order offences)." : "") +
        (div ? ` Division population about ${r.pop.toLocaleString()} (worked back from the rates QPS publishes).` : ` Population about ${r.pop.toLocaleString()} (2021 Census, adjusted to the ABS ${CRIME.population_year} estimate).`)
      : `${CRIME.period.from} 至 ${CRIME.period.to} 每 1,000 居民的罪案数（括号里是${R().avgName}）：` + CRIME_KEYS.filter(k => CRIME.categories[k]).map(one).join(T("；", "; ")) +
      `。` + (change == null ? "" : `\n全部罪案比前 12 个月${vsAvg(change).replace("高", "多").replace("低", "少")}。`) +
      (CRIME.scope === "person_property" ? "南澳公开的数据只有针对人身和财产的罪案（不含毒品、扰乱秩序等）。" : "") +
      (div ? `分区人口约 ${r.pop.toLocaleString()}（按 QPS 公布的比率推算）。` : `人口约 ${r.pop.toLocaleString()}（2021 年人口普查，按澳洲统计局 ${CRIME.population_year} 年估计调整）。`),
    links: [R().crimeLink]
  };
}

// ---------- 学校 ----------
// 两个经纬度之间的直线距离（公里）
function distKm([x1, y1], [x2, y2]) {
  const r = Math.PI / 180, dy = (y2 - y1) * r, dx = (x2 - x1) * r * Math.cos((y1 + y2) / 2 * r);
  return 6371 * Math.sqrt(dx * dx + dy * dy);
}
const kmText = d => d < 0.95 ? Math.round(d * 10) * 100 + T(" 米", " m") : d.toFixed(1) + T(" 公里", " km");
const yearNo = y => /^Y\d/.test(y) ? String(+y.slice(1)) : "K";
// 年级：西澳是 lo / hi（KIN、Y06），新州是一句英文（Kindergarten to Year 6）
const yearsText = s => s.lo ? (GEP.en ? (/^K/.test(yearNo(s.lo)) ? "" : "Years ") + `${yearNo(s.lo)}–${yearNo(s.hi)}` : `${yearNo(s.lo)}–${yearNo(s.hi)} 年级`)
  : s.y && /Year/.test(s.y) ? (GEP.en ? s.y : s.y.replace("Kindergarten", "K").replace("Preschool", "学前").replace(/Year /g, "").replace(" to ", "–") + " 年级")
  : ((GEP.en ? { P: "primary", S: "secondary", K12: "primary to secondary" } : { P: "小学", S: "中学", K12: "小学到中学" })[s.k] || "");
const shortSchool = n => n.replace(/ State High School$/, " SHS").replace(/ State School$/, " SS").replace(/ State College$/, " SC").replace(/ Senior High School$/, " SHS").replace(/ District High School$/, " DHS").replace(/ Primary School$/, " PS")
  .replace(/ Public School$/, " PS").replace(/ High School$/, " HS").replace(/ Secondary College$/, " SC").replace(/ Community College$/, " CC");
const fullySelective = s => s.sel === 1 || s.sel === "F";   // 全部考试入学，没有学区（西澳 Perth Modern；新州 James Ruse 等）
const isPubP = s => s.g === 1 && !fullySelective(s) && (s.k === "P" || s.k === "K12");   // 普通公立小学
const isPubS = s => s.g === 1 && !fullySelective(s) && (s.k === "S" || s.k === "K12");   // 普通公立中学
const isSelectiveHigh = s => s.g === 1 && fullySelective(s) && (s.k === "S" || s.k === "K12");
const isPrivate = s => s.g === 0 && s.k !== "X";
const nearestSchools = (pt, test, n) => SCHOOLS.schools.filter(test).map(s => ({ s, d: distKm(pt, [s.lon, s.lat]) })).sort((a, b) => a.d - b.d).slice(0, n);
const schoolUrl = s => s.g === 1
  ? (state.region === "WA" ? "https://www.det.wa.edu.au/schoolsonline/overview.do?schoolID=" + encodeURIComponent(s.c) : (s.w || R().finder.u))
  : "https://www.google.com/search?q=" + encodeURIComponent(`${s.n} ${s.t || ""} ${R().slug.toUpperCase()}`);
const schoolKind = s => GEP.en
  ? (s.g === 1 ? "Government " : "Non-government ") + ({ P: "primary", S: "secondary", K12: "primary and secondary", X: "special school or other" }[s.k] || "school") +
    (fullySelective(s) ? " (selective, all entry by exam)" : s.sel === "P" ? " (some selective classes)" : "") + ({ B: ", boys", G: ", girls" }[s.sx] || "")
  : (s.g === 1 ? "公立" : "私立") + ({ P: "小学", S: "中学", K12: "小学 + 中学", X: "特殊学校等" }[s.k] || "") +
  (fullySelective(s) ? "（精英中学，全部考试入学）" : s.sel === "P" ? "（部分班级考试入学）" : "") + ({ B: "，男校", G: "，女校" }[s.sx] || "");
const schoolCheck = c => REGIONS[c.region || state.region].zones ? schoolCheckZones(c.pt) : schoolCheckWA(c.pt);
const targetSchools = () => state.criteria.targets.map(t => SCHOOLS.schools.find(x => x.c === t.c && x.g === 1)).filter(Boolean);

function schoolCheckWA(pt) {
  if (!SCHOOLS) return { level: "err", text: T("学校名单没有加载到", "The school list didn't load") };
  const p = nearestSchools(pt, isPubP, 2), s = nearestSchools(pt, isPubS, 2);
  if (!p.length || !s.length || p[0].d > 60) return { level: "info", text: state.region === "WA" ? T("附近没有学校数据（只覆盖珀斯和皮尔地区）", "No school data nearby (only Perth and Peel are covered)") : T("附近没有学校数据", "No school data nearby") };
  const priv = nearestSchools(pt, isPrivate, 6).filter(x => x.d <= 2);
  const item = x => T(`${x.s.n}（${[yearsText(x.s), kmText(x.d)].filter(Boolean).join("，")}）`, `${x.s.n} (${[yearsText(x.s), kmText(x.d)].filter(Boolean).join(", ")})`);
  // 目标学校：按小学、中学分开看；这一级有目标时，最近的那所必须是目标之一
  const targets = targetSchools();
  const tp = targets.filter(isPubP), ts = targets.filter(isPubS);
  const miss = [];
  if (tp.length && !tp.includes(p[0].s)) miss.push(T("小学", "primary"));
  if (ts.length && !ts.includes(s[0].s)) miss.push(T("中学", "secondary"));
  const hasTarget = tp.length + ts.length > 0;
  return {
    level: !hasTarget ? "info" : miss.length ? "warn" : "ok",
    flag: { p: p[0].d, s: s[0].d, target: hasTarget ? miss.length === 0 : null, miss, why: T(`最近的公立${miss.join(T("、", ", "))}不是目标学校`, `the nearest government ${miss.join(" and ")} school isn't your target`) },
    text: T(`小学 ${shortSchool(p[0].s.n)} ${kmText(p[0].d)} · 中学 ${shortSchool(s[0].s.n)} ${kmText(s[0].d)}` +
      (hasTarget ? (miss.length ? `（最近的公立${miss.join(T("、", ", "))}不是目标学校）` : "（最近的就是目标学校）") : ""),
      `Primary ${shortSchool(p[0].s.n)} ${kmText(p[0].d)} · secondary ${shortSchool(s[0].s.n)} ${kmText(s[0].d)}` +
      (hasTarget ? (miss.length ? ` (the nearest government ${miss.join(" and ")} school isn't your target)` : " (the nearest is your target school)") : "")),
    detail: T(`公立小学：${p.map(item).join(T("、", ", "))}\n公立中学：${s.map(item).join(T("、", ", "))}\n` +
      (priv.length ? `2 公里内的私立学校：${priv.map(item).join(T("、", ", "))}` : "2 公里内没有私立学校"),
      `Government primary: ${p.map(item).join(", ")}\nGovernment secondary: ${s.map(item).join(", ")}\n` +
      (priv.length ? `Non-government schools within 2 km: ${priv.map(item).join(", ")}` : "No non-government schools within 2 km")),
    more: state.region === "TAS"
      ? T("距离是直线距离。塔州公立学校按学区（intake area）招生，学区图没有公开，最近的学校不一定是学区学校，买之前请用教育部的 Find your local school 核对。公立高中（High School）大多是 7–10 年级，11–12 年级在 college。",
          "Distances are straight-line. Tasmanian government schools enrol by intake area, and the intake area map isn't published, so the nearest school isn't always your local school; check with the department's Find your local school before buying. Government high schools mostly cover Years 7–10, with Years 11–12 at a college.")
      : T("距离是直线距离。公立学校按学区（local intake area）招生，最近的学校不一定就是学区学校，买之前请在学校资料页核对。", "Distances are straight-line. Government schools enrol by local intake area and the nearest school isn't always your local school, so check the school's profile page before buying."),
    links: state.region === "TAS" ? [{ t: R().finder.t + T("（教育部查学区）", " (check intake areas)"), u: R().finder.u }]
      : [{ t: shortSchool(p[0].s.n) + T(" 资料和学区", " profile and intake area"), u: schoolUrl(p[0].s) }, { t: shortSchool(s[0].s.n) + T(" 资料和学区", " profile and intake area"), u: schoolUrl(s[0].s) }]
  };
}

// 新州学区：边界切成小块，按需要下载（见 scripts/update_househunt_nsw.rb）
const CATCH_TILES = {}, CATCH_LOADING = {};
// 新州的学区类型（PRIMARY…）和维州的（P、Y7…）
const CATCH_TYPE_CN = GEP.en ? { PRIMARY: "", INFANTS: "infants K–2", CENTRAL_PRIMARY: "central school", HIGH_COED: "co-ed", HIGH_BOYS: "boys", HIGH_GIRLS: "girls", CENTRAL_HIGH: "central school",
    P: "", Y7: "", SS: "single-sex school", JS: "Years 7–9", SR: "senior campus" } : { PRIMARY: "", INFANTS: "幼小 K–2", CENTRAL_PRIMARY: "中心学校", HIGH_COED: "男女合校", HIGH_BOYS: "男校", HIGH_GIRLS: "女校", CENTRAL_HIGH: "中心学校",
  P: "", Y7: "", SS: "单性别学校", JS: "初中 7–9 年级", SR: "高中部" };
const catchKey = name => R().dir + name;   // 每个州都有 t0.json，按州分开记
function catchTileName(pt) {
  if (!CATCH_INDEX) return null;
  const t = CATCH_INDEX.tiles.find(b => pt[0] >= b[0] && pt[0] < b[2] && pt[1] >= b[1] && pt[1] < b[3]);
  return t ? catchKey(t[4]) : null;
}
function loadCatchTile(name) {
  if (!CATCH_LOADING[name]) {
    // ?v=…：学区更新后切块会变，带上索引的更新时间，浏览器就不会用旧的缓存
    CATCH_LOADING[name] = fetch(name.replace(/([^/]+)$/, "catchments/$1") + "?v=" + encodeURIComponent(CATCH_INDEX.updated || "")).then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => { CATCH_TILES[name] = j || { f: [] }; dataArrived(); return CATCH_TILES[name]; });
  }
  return CATCH_LOADING[name];
}
// 这个点在哪些学区里。undefined = 正在下载，null = 没有学区数据
function catchmentsAt(pt) {
  if (!CATCH_INDEX) return null;
  const name = catchTileName(pt);
  if (!name) return [];
  const tile = CATCH_TILES[name];
  if (!tile) { loadCatchTile(name); return undefined; }
  const inside = rings => rings.reduce((acc, r) => pointInRing(pt, r) ? !acc : acc, false);
  return tile.f.filter(f => inside(f[3])).map(([id, t, ct]) => ({ id, t, ct }));
}
async function ensureCatchments(pt) { const n = R().zones && catchTileName(pt); if (n && !CATCH_TILES[n]) await loadCatchTile(n); }

function schoolCheckZones(pt) {
  if (!SCHOOLS) return { level: "err", text: T("学校名单没有加载到", "The school list didn't load") };
  const z = catchmentsAt(pt);
  if (z === undefined) return { level: "pending", text: T("正在读取学区…", "Loading school zones…") };
  const byCode = code => SCHOOLS.schools.find(s => s.c === code && s.g === 1);
  const zp = (z || []).filter(f => f.t === "P").map(f => ({ ...f, s: byCode(f.id) })).filter(f => f.s);
  // 同一所中学可能有两个学区（昆州：初中、高中），只列一次（初中的优先）
  const zs = (z || []).filter(f => f.t === "S").map(f => ({ ...f, s: byCode(f.id) })).filter(f => f.s)
    .sort((a, b) => (a.ct === "SR") - (b.ct === "SR")).filter((f, i, a) => a.findIndex(g => g.id === f.id) === i);
  const dist = s => distKm(pt, [s.lon, s.lat]);
  const near = (test, n) => nearestSchools(pt, test, n);
  const priv = near(isPrivate, 6).filter(x => x.d <= 2);
  const sel = near(isSelectiveHigh, 2).filter(x => x.d <= 15);
  const item = (s, extra) => T(`${s.n}（${[extra, yearsText(s), kmText(dist(s))].filter(Boolean).join("，")}）`, `${s.n} (${[extra, yearsText(s), kmText(dist(s))].filter(Boolean).join(", ")})`);
  // 目标学校：这一级有目标时，这个地址要在其中一所的学区里
  const targets = targetSchools();
  const tp = targets.filter(isPubP), ts = targets.filter(isPubS);
  const miss = [];
  // 南澳：没有学区的目标学校，按「最近的公立学校就是它」判断
  const zoned = CATCH_INDEX && CATCH_INDEX.zoned ? new Set(CATCH_INDEX.zoned) : null;
  const nearP = near(isPubP, 1)[0], nearS = near(isPubS, 1)[0];
  const hitP = t => zp.some(f => f.s === t) || (zoned && !zoned.has(t.c) && nearP && nearP.s === t);
  const hitS = t => zs.some(f => f.s === t) || (zoned && !zoned.has(t.c) && nearS && nearS.s === t);
  if (tp.length && !tp.some(hitP)) miss.push(T("小学", "primary"));
  if (ts.length && !ts.some(hitS)) miss.push(T("中学", "secondary"));
  const hasTarget = tp.length + ts.length > 0;
  const pDist = zp.length ? Math.min(...zp.map(f => dist(f.s))) : (near(isPubP, 1)[0] || {}).d;
  const zs7 = zs.filter(f => f.ct !== "SR");   // 距离按 7 年级能入读的中学算（维州的高中部只收 10/11–12 年级）
  const sDist = zs7.length ? Math.min(...zs7.map(f => dist(f.s))) : (near(isPubS, 1)[0] || {}).d;
  const partial = R().zonesPartial;   // 南澳：没有学区时显示最近的学校
  const noneTxt = x => partial && x ? T(`${shortSchool(x.s.n)}（没有学区，最近 ${kmText(x.d)}）`, `${shortSchool(x.s.n)} (no zone; nearest, ${kmText(x.d)})`) : "—";
  const zoneTxt = (list, none) => list.length ? list.map(f => shortSchool(f.s.n) + (CATCH_TYPE_CN[f.ct] ? T(`（${CATCH_TYPE_CN[f.ct]}）`, ` (${CATCH_TYPE_CN[f.ct]})`) : "")).join(" / ") : none;
  const lines = [
    T("学区小学：", "Zoned primary: ") + (zp.length ? zp.map(f => item(f.s, CATCH_TYPE_CN[f.ct])).join(T("、", ", ")) : partial && nearP ? T(`没有学区；最近的公立小学 ${item(nearP.s)}`, `No zone; nearest government primary ${item(nearP.s)}`) : T("没有查到", "none found")),
    T("学区中学：", "Zoned secondary: ") + (zs.length ? zs.map(f => item(f.s, CATCH_TYPE_CN[f.ct])).join(T("、", ", ")) : partial && nearS ? T(`没有学区；最近的公立中学 ${item(nearS.s)}`, `No zone; nearest government secondary ${item(nearS.s)}`) : T("没有查到", "none found")),
    sel.length ? (R().selName || T("精英中学（考试入学，没有学区）", "Selective schools (entry by exam, no zone)")) + T("：", ": ") + sel.map(x => T(`${x.s.n}（${kmText(x.d)}）`, `${x.s.n} (${kmText(x.d)})`)).join(T("、", ", ")) : "",
    priv.length ? T("2 公里内的私立学校：", "Non-government schools within 2 km: ") + priv.map(x => T(`${x.s.n}（${kmText(x.d)}）`, `${x.s.n} (${kmText(x.d)})`)).join(T("、", ", ")) : partial ? "" : T("2 公里内没有私立学校", "No non-government schools within 2 km")
  ].filter(Boolean);
  return {
    level: z === null ? "info" : !hasTarget ? "info" : miss.length ? "warn" : "ok",
    flag: { p: pDist, s: sDist, target: hasTarget ? miss.length === 0 : null, miss, why: T(`不在目标${miss.join(T("、", ", "))}的学区`, `not in the target ${miss.join(" or ")} school's zone`) },
    text: z === null ? T("学区数据没有加载到", "The school zone data didn't load") :
      T(`学区：小学 ${zoneTxt(zp, noneTxt(nearP))} · 中学 ${zoneTxt(zs, noneTxt(nearS))}` + (hasTarget ? (miss.length ? `（不在目标${miss.join(T("、", ", "))}的学区）` : "（在目标学校学区里）") : ""),
        `Zones: primary ${zoneTxt(zp, noneTxt(nearP))} · secondary ${zoneTxt(zs, noneTxt(nearS))}` + (hasTarget ? (miss.length ? ` (not in the target ${miss.join(" or ")} school's zone)` : " (in the target school's zone)") : "")),
    detail: lines.join("\n"),
    more: T(`学区按${R().edu} ${CATCH_INDEX && CATCH_INDEX.enrolment_year || ""} 学年的边界（${R().zoneWord}），住在学区里就有权入读。边界附近的地址请用 ${R().finder.t} 核对；有的学校学区外的名额很少。` +
      (partial ? "南澳只有一部分热门学校有学区；没有学区的地方一般按就近入学（以学校为准）。南澳没有公开的私立学校名单。" : ""),
      `Zones follow the ${R().edu} boundaries for the ${CATCH_INDEX && CATCH_INDEX.enrolment_year || ""} school year (${R().zoneWord}); living in the zone gives the right to enrol. Near a boundary, check with ${R().finder.t}; some schools take very few students from outside their zone.` +
      (partial ? " Only some popular SA schools have zones; elsewhere children usually go to a nearby school (the school decides). SA has no public list of non-government schools." : "")),
    links: [...zp, ...zs].slice(0, 3).map(f => ({ t: shortSchool(f.s.n) + T(" 学校网站", " website"), u: schoolUrl(f.s) })).filter(l => l.u !== R().finder.u)
      .concat([{ t: R().finder.t + T("（教育部查学区）", " (check school zones)"), u: R().finder.u }])
  };
}

// 学区等数据下载完成后，刷新用到它的地方
let dataArrivedPending = false;
function dataArrived() {
  if (dataArrivedPending) return;
  dataArrivedPending = true;
  requestAnimationFrame(() => {
    dataArrivedPending = false;
    renderCandidates(); drawCandidates();
    if (popupCandId && candPopup && candPopup.isOpen()) showCandidateOnMap(popupCandId, false);
  });
}

// onEach(id, 结果)：每查完一项就调用一次（候选房源卡片用它一项一项地先显示出来）
async function runChecks(site, ids, cand, onEach, region = state.region) {
  const out = {};
  // 规划要用到 strata 的结果，所以先查 strata
  const list = activeChecks(region).filter(c => !c.live && (!ids || ids.includes(c.id)));
  const first = list.filter(c => c.id === "strata"), rest = list.filter(c => c.id !== "strata");
  for (const group of [first, rest]) {
    await Promise.all(group.map(async c => {
      try { out[c.id] = await c.run(site, cand ? { ...cand, checks: { ...(cand.checks || {}), ...out } } : { checks: out }); }
      catch (e) { out[c.id] = { level: "err", text: T("查询失败，稍后点「重新检查」", "The check failed; try 'Check again' later"), detail: String(e.message || e) }; }
      if (onEach) onEach(c.id, out[c.id]);
    }));
  }
  return out;
}

// ============================================================
//  条件 → 是否符合
// ============================================================
function evaluate(c) {
  const k = state.criteria, why = [];
  const sub = (c.suburb || String(c.address).split(",").pop()).trim().toUpperCase();
  if (k.suburbs.length && !k.nearby && !k.suburbs.some(s => s.n.toUpperCase() === sub)) why.push(T("不在所选区域", "not in your suburbs"));
  if (c.price > 0) {
    if (k.maxPrice && c.price > k.maxPrice) why.push(isRent() ? T("租金高于 ", "rent above ") + rentLabel(k.maxPrice) : T("价格高于 ", "price above ") + wan(k.maxPrice));
    if (k.minPrice && c.price < k.minPrice) why.push(isRent() ? T("租金低于 ", "rent below ") + rentLabel(k.minPrice) : T("价格低于 ", "price below ") + wan(k.minPrice));
  }
  if (k.types.length && c.type && !k.types.includes(c.type)) why.push(T("房型不符", "wrong property type"));
  if (k.beds && c.beds != null && c.beds < k.beds) why.push(T(`卧室少于 ${k.beds}`, `fewer than ${k.beds} bedrooms`));
  if (k.baths && c.baths != null && c.baths < k.baths) why.push(T(`浴室少于 ${k.baths}`, `fewer than ${k.baths} bathrooms`));
  if (k.cars && c.cars != null && c.cars < k.cars) why.push(T(`车位少于 ${k.cars}`, `fewer than ${k.cars} car spaces`));
  const st = c.checks && c.checks.strata;
  const land = landFor(c);
  if (land != null) {
    if (k.minLand && land < k.minLand) why.push(T(`土地小于 ${k.minLand} m²`, `land under ${k.minLand} m²`));
    if (k.maxLand && land > k.maxLand) why.push(T(`土地大于 ${k.maxLand} m²`, `land over ${k.maxLand} m²`));
  }
  if (st && st.flag != null) {
    if (k.strata === "no" && st.flag) why.push(T("是 strata", "strata"));
    if (k.strata === "only" && !st.flag) why.push(T("不是 strata", "not strata"));
  }
  if (k.flood === "exclude" && c.checks && c.checks.flood && c.checks.flood.flag) why.push(T("在洪水区", "in a flood area"));
  if (k.fire === "exclude" && c.checks && c.checks.fire && c.checks.fire.flag) why.push(T("在山火易发区", "bushfire prone"));
  if (k.crime !== "any") {
    const cr = crimeCheck(c);
    if (cr.flag != null && cr.flag > (k.crime === "avg" ? 1.1 : 1.25)) why.push(T(`${cr.district}犯罪率${k.crime === "avg" ? "高于" + R().avgName : "明显偏高"}`, `crime in ${cr.district} ${k.crime === "avg" ? "above the " + R().avgName : "clearly high"}`));
  }
  if (k.primaryKm || k.secondaryKm || k.targets.length) {
    const f = schoolCheck(c).flag;   // 学区还在下载时没有 flag，先不判断
    if (f) {
      const label = R().zones ? T("学区", "zoned ") : "";
      if (k.primaryKm && f.p > k.primaryKm) why.push(T(`${label}公立小学超过 ${k.primaryKm} 公里`, `${label}government primary more than ${k.primaryKm} km away`));
      if (k.secondaryKm && f.s > k.secondaryKm) why.push(T(`${label}公立中学超过 ${k.secondaryKm} 公里`, `${label}government secondary more than ${k.secondaryKm} km away`));
      if (f.target === false) why.push(f.why);
    }
  }
  return { ok: why.length === 0, why };
}

// ============================================================
//  ① 条件和搜索链接
// ============================================================
function buildSelect(sel, steps, label, anyText) {
  sel.innerHTML = `<option value="0">${anyText}</option>` + steps.map(v => `<option value="${v}">${label(v)}</option>`).join("");
}
// 「按预算找区」可以填任何金额（例如 68 万）：价格下拉选单里没有这个数时按大小插进去一项
function ensurePriceOption(sel, v) {
  if (!v || [...sel.options].some(o => Number(o.value) === v)) return;
  sel.insertBefore(new Option((isRent() ? rentLabel : priceLabel)(v), String(v)), [...sel.options].find(o => Number(o.value) > v) || null);
}
// ① 的价格下拉选单：买房是房价，租房是每周租金（换买 / 租时重建）
function buildPriceSelects() {
  for (const id of ["minPrice", "maxPrice"]) buildSelect($(id), isRent() ? RENT_STEPS : PRICE_STEPS, isRent() ? rentLabel : priceLabel, T("不限", "Any"));
}
function buildSeg(el, values) {
  el.innerHTML = values.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join("");
}
function setSeg(el, v) { el.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))); }
function onSeg(el, fn) { el.addEventListener("click", e => { const b = e.target.closest("button"); if (b && el.contains(b)) { setSeg(el, b.dataset.v); fn(b.dataset.v); } }); }

// 换州后，页面上跟州有关的文字、提示和下拉名单
function renderRegionUI() {
  const r = R();
  document.body.dataset.region = r.code;
  setSeg($("regionSeg"), r.code);
  $("pageTitle").textContent = r.title;
  $("basemap").querySelector('[data-v="aerial"]').textContent = r.aerialLabel || T("航拍图", "Aerial");
  document.title = r.title;
  $("suburbInput").placeholder = T("输入区域名，", "Suburb name, ") + r.suburbExample;
  $("addrInput").placeholder = r.addrExample;
  $("schoolInput").placeholder = r.schoolExample;
  $("schoolHint").textContent = r.schoolHint;
  $("mapHint").textContent = r.mapHint;
  $("loanHint").textContent = T(`估算用，不是贷款或理财建议；以银行和 ${r.revenue} 为准`, `An estimate only, not loan or financial advice; your bank and ${r.revenue} have the final say`);
  $("rentHint").textContent = r.code === "WA" ? T("估算用；押金等规定以西澳政府 Consumer Protection 为准", "An estimate only; WA Consumer Protection's rules have the final say")
    : T("估算用；押金、预付租金的上限各州不同，目前只算了西澳的", "An estimate only; bond and rent-in-advance limits differ by state, and only WA's are included so far");
  $("crimeRule").querySelector('[data-v="avg"]').textContent = T("不高于" + r.avgName, "No higher than the " + r.avgName);
  $("suburbList").innerHTML = SUBURBS.map(s => `<option value="${esc(s.n)} ${esc(s.p)}"></option>`).join("");
  $("schoolList").innerHTML = SCHOOLS ? SCHOOLS.schools.filter(s => isPubP(s) || isPubS(s)).map(s => `<option value="${esc(s.n)}"></option>`).join("") : "";
  $("addrResults").innerHTML = "";
}

function renderCriteria() {
  const k = state.criteria;
  $("suburbChips").innerHTML = k.suburbs.map((s, i) =>
    `<span class="chip">${esc(s.n)} ${esc(s.p)}<button type="button" data-i="${i}" aria-label="${T("删除", "Remove")} ${esc(s.n)}">×</button></span>`).join("");
  $("nearby").checked = k.nearby;
  setSeg($("mode"), k.mode);
  $("types").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(k.types.includes(b.dataset.v))));
  ensurePriceOption($("minPrice"), k.minPrice); ensurePriceOption($("maxPrice"), k.maxPrice);
  $("minPrice").value = k.minPrice; $("maxPrice").value = k.maxPrice;
  setSeg($("beds"), k.beds); setSeg($("baths"), k.baths); setSeg($("cars"), k.cars);
  $("minLand").value = k.minLand; $("maxLand").value = k.maxLand;
  setSeg($("build"), k.build);
  $("keywords").value = k.keywords;
  $("excludeOffer").checked = k.excludeOffer;
  $("pets").checked = !!k.pets; $("furnished").checked = !!k.furnished;
  setSeg($("strataRule"), k.strata); setSeg($("floodRule"), k.flood); setSeg($("fireRule"), k.fire);
  setSeg($("crimeRule"), k.crime); setSeg($("primaryKm"), k.primaryKm); setSeg($("secondaryKm"), k.secondaryKm);
  $("schoolChips").innerHTML = k.targets.map((t, i) =>
    `<span class="chip">${esc(t.n)}<button type="button" data-i="${i}" aria-label="${T("删除", "Remove")} ${esc(t.n)}">×</button></span>`).join("");
}

// 所选区域的对比表：警区犯罪率、区内的公立学校
// ============================================================
//  区域房价：澳洲统计局（ABS）Data by Region 按统计区（SA2）公布的一年成交中位价
//  数据：各州的 prices.json（scripts/update_suburb_prices.rb 每天检查，ABS 每年更新一次）
//    years：财年结束的年份（2025 = 2024 年 7 月到 2025 年 6 月）
//    sa2：每个统计区的独立屋（h）、联排 / 单元房（u）中位价和宗数（hc、uc），每年一个数，没公布是 null
//    city：首府 / 州其他地区（例如大珀斯）的中位价；sub：每个区（"名字|邮编"）在哪些统计区、各占多少
//  候选房源用它的位置查 ABS 地图服务得到所在统计区（c.sa2，存起来）；查不到时按区名对照
// ============================================================
const ABS_SA2 = "https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/MapServer/0";   // ABS 公开地图服务：统计区边界
const PKIND = { h: T("独立屋", "Houses"), u: T("联排 / 单元房", "Units / townhouses") };
const PKIND_MEDIAN = { h: T("独立屋中位价", "Median house price"), u: T("联排 / 单元房中位价", "Median unit / townhouse price") };
const fyText = y => `${y - 1}-${String(y).slice(2)}`;   // 财年：2025 → "2024-25"
const pctText = x => x == null ? "—" : (x >= 0 ? "+" : "−") + Math.abs(Math.round(x * 100)) + "%";
const cityName = c => GEP.en ? c.n : c.zh;

// 一个区（名字 + 邮编）在哪些统计区：[[SA2 代码, 百分比], …]，占多数的在前
function suburbAreas(name, pc) {
  if (!PRICES || !PRICES.sub || !name) return null;
  const n = String(name).toUpperCase().replace(/\s+/g, " ").trim();
  if (pc && PRICES.sub[n + "|" + pc]) return PRICES.sub[n + "|" + pc];
  const k = Object.keys(PRICES.sub).find(x => x.slice(0, x.lastIndexOf("|")) === n);   // 邮编对不上时只按名字
  return k ? PRICES.sub[k] : null;
}
// 一个统计区（或首府整体）某种房子（h / u）最新一年的中位价、宗数，以及和 5 年前比
function areaStat(a, kind) {
  const v = a && a[kind]; if (!v) return null;
  const n = a[kind + "c"] || [], ys = PRICES.years;
  let i = v.length - 1; while (i >= 0 && v[i] == null) i--;
  if (i < 0) return null;
  let k = Math.max(0, i - 5); while (k < i && v[k] == null) k++;
  return { price: v[i], year: ys[i], count: n[i], from: k < i ? v[k] : null, fromYear: ys[k], change: k < i ? v[i] / v[k] - 1 : null, old: i < v.length - 1 };
}
// 卡片里的小走势图（只是看形状；数字在文字里）
function sparkSvg(v, w = 132, h = 28) {
  const pts = v.map((y, i) => [i, y]).filter(p => p[1] != null);
  if (pts.length < 2) return "";
  const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), span = hi - lo || 1;
  const X = i => 4 + i * (w - 8) / (v.length - 1), Y = y => h - 4 - (y - lo) / span * (h - 8);
  let d = "", on = false;
  v.forEach((y, i) => { if (y == null) { on = false; return; } d += (on ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1); on = true; });
  const [li, lv] = pts[pts.length - 1];
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<circle cx="${X(li).toFixed(1)}" cy="${Y(lv).toFixed(1)}" r="3" fill="var(--s1)"/></svg>`;
}

// 候选房源（或地图上点的位置）的「区域房价」
function priceCheck(c) {
  if (!PRICES) return { level: "err", text: T("区域房价资料没有加载到", "Couldn't load area prices") };
  const w = suburbAreas(c.suburb, c.postcode);
  const code = c.sa2 && PRICES.sa2[c.sa2] ? c.sa2 : w && w[0][0];
  const a = code && PRICES.sa2[code];
  if (!a) return { level: "info", text: T("ABS 没有这个区的房价统计", "No ABS price figures for this area") };
  const kinds = ["unit", "townhouse", "villa"].includes(c.type) ? ["u", "h"] : ["h", "u"];
  let k = kinds[0], st = areaStat(a, k);
  if (!st) { k = kinds[1]; st = areaStat(a, k); }
  if (!st) return { level: "info", text: T(`「${a.n}」成交太少，ABS 没有公布中位价`, `Too few sales in ${a.n} for the ABS to publish a median`) };
  const o = k === "h" ? "u" : "h", os = areaStat(a, o), city = PRICES.city && PRICES.city[a.g], cs = city && areaStat(city, k);
  // 推到现在的估计（首府 ABS 每季成交中位价的涨跌，见「按预算找区」）；季度数字没有加载到时只写年度中位价
  const nf = nowFactor(a.g, k, st.year), now = nf ? Math.round(st.price * nf.f / 1000) * 1000 : null;
  const cmp = (x, y) => x > y ? T(`高 ${Math.round((x / y - 1) * 100)}%`, `${Math.round((x / y - 1) * 100)}% higher`) : x < y ? T(`低 ${Math.round((1 - x / y) * 100)}%`, `${Math.round((1 - x / y) * 100)}% lower`) : T("一样", "the same");
  const lines = [T(`ABS 统计区「${a.n}」${fyText(st.year)} 年度（7 月到次年 6 月）${PKIND[k]}成交${st.count != null ? ` ${st.count} 宗` : ""}的中位价。`,
                   `ABS statistical area "${a.n}", ${PKIND[k].toLowerCase()} sold in ${fyText(st.year)} (July to June)${st.count != null ? `: ${st.count} sales` : ""}.`)];
  if (st.change != null) lines.push(T(`比 ${fyText(st.fromYear)} 年度（${money(st.from)}）${st.change >= 0 ? "涨" : "跌"}了 ${Math.abs(Math.round(st.change * 100))}%。`,
                                      `${st.change >= 0 ? "Up" : "Down"} ${Math.abs(Math.round(st.change * 100))}% on ${fyText(st.fromYear)} (${money(st.from)}).`));
  if (now) lines.push(T(`${nowFactorText(nf, k, st.year)}；照这个比例，这个统计区现在约 ${money(now)}（估计）。`, `${nowFactorText(nf, k, st.year)}; at the same rate this area would be about ${money(now)} now (an estimate).`));
  if (os) lines.push(T(`${PKIND_MEDIAN[o]} ${money(os.price)}${os.count != null ? `（${os.count} 宗）` : ""}。`, `${PKIND_MEDIAN[o]}: ${money(os.price)}${os.count != null ? ` (${os.count} sales)` : ""}.`));
  if (cs && cs.year === st.year) lines.push(T(`${cityName(city)}整体 ${money(cs.price)}，这个统计区${cmp(st.price, cs.price)}。`, `${cityName(city)} overall: ${money(cs.price)}; this area is ${cmp(st.price, cs.price)}.`));
  if (c.price != null) lines.push(now ? T(`你填的价格 ${money(c.price)}，比估计现在的中位价${cmp(c.price, now)}。`, `Your price of ${money(c.price)} is ${cmp(c.price, now)} than the estimated current median.`.replace("the same than", "the same as"))
                                      : T(`你填的价格 ${money(c.price)}，比这个中位价${cmp(c.price, st.price)}。`, `Your price of ${money(c.price)} is ${cmp(c.price, st.price)} than this median.`.replace("the same than this median", "the same as this median")));
  if (!c.sa2 && w && w.length > 1 && w[0][1] < 90) lines.push(T(`${c.suburb} 跨几个统计区，这里用占多数的那个（约 ${w[0][1]}%）。`, `${c.suburb} spans several statistical areas; this is the main one (about ${w[0][1]}%).`));
  lines.push(T("中位价受那一年卖掉的是什么房子影响（大小、新旧、地块），只能看大概水平和走势。", "A median depends on which homes happened to sell that year (size, age, land), so use it for the general level and trend only."));
  return { level: "info", text: `${PKIND_MEDIAN[k]} ${money(st.price)}${T(`（${wan(st.price)}，${fyText(st.year)} 年度）`, ` (${fyText(st.year)})`)}` + (now ? T(`；估计现在约 ${wan(now)}`, `; about ${kShort(now)} now (estimate)`) : ""),
           detail: lines.join("\n"), spark: sparkSvg(a[k]) };
}

// 用候选房源的位置查它在哪个统计区（一个区跨几个统计区时更准）；查到存在 c.sa2，查不到就按区名对照
const sa2Asked = new Set();
async function ensureSa2(c) {
  if (c.sa2 || !c.pt || sa2Asked.has(c.id)) return;
  sa2Asked.add(c.id);
  try {
    const [r] = await arcQuery(ABS_SA2, atPoint(c.pt, { outFields: "sa2_code_2021" }));
    const code = r && String(r.sa2_code_2021 || r.SA2_CODE_2021 || "");
    const live = state.candidates.find(x => x.id === c.id);
    if (!code || !live) return;
    live.sa2 = code;
    saveState(); renderCandidates();
  } catch (e) { /* ABS 地图服务暂时连不上：按区名对照，下次打开页面再查 */ }
}

// 「所选区域对比」下面的区域房价：表格 + 走势图
let priceResizeTimer = null;
addEventListener("resize", () => { clearTimeout(priceResizeTimer); priceResizeTimer = setTimeout(() => { if ($("suburbPrices").innerHTML && !isRent()) renderPrices(); }, 200); });
function renderPrices() {
  const box = $("suburbPrices"), subs = state.criteria.suburbs;
  if (!subs.length || !PRICES) { box.innerHTML = ""; return; }
  const ys = PRICES.years, last = ys[ys.length - 1], from = ys[Math.max(0, ys.length - 6)];
  const rows = subs.map(s => { const w = suburbAreas(s.n, s.p); return { s, w, code: w && w[0][0], a: w && PRICES.sa2[w[0][0]] }; });
  const cells = (a, k) => {
    const st = a && areaStat(a, k);
    if (!st) return `<td class="num">—</td><td class="num">—</td>`;
    const notes = (st.old ? `<small class="sub">${fyText(st.year)}</small>` : "") + (st.count != null ? `<small class="sub">${T(st.count + " 宗", st.count + " sales")}</small>` : "");
    return `<td class="num">${money(st.price)}${notes}</td><td class="num">${pctText(st.change)}${st.change != null && st.fromYear !== from ? `<small class="sub">${T("比 ", "vs ")}${fyText(st.fromYear)}</small>` : ""}</td>`;
  };
  const share = p => `<small class="sub">${T(`这个区约 ${p}% 在这里`, `about ${p}% of the suburb`)}</small>`;
  // 一个区跨几个统计区时：主行是住宅最多的那个，另外占 25% 以上的各加一行（例如 Parramatta 的 CBD 部分没有独立屋成交，另一部分有）
  const body = rows.map(({ s, w, a }) => `<tr><td><b>${esc(s.n)}</b></td><td>${a ? esc(a.n) + (w.length > 1 && w[0][1] < 90 ? share(w[0][1]) : "") : T("对不上统计区", "No matching area")}</td>${cells(a, "h")}${cells(a, "u")}</tr>` +
    (w || []).slice(1).filter(([c, p]) => p >= 25 && PRICES.sa2[c]).map(([c, p]) => `<tr><td></td><td>+ ${esc(PRICES.sa2[c].n)}${share(p)}</td>${cells(PRICES.sa2[c], "h")}${cells(PRICES.sa2[c], "u")}</tr>`).join("")).join("");
  // 首府 / 州其他地区的整体数字（所选区域属于哪几个就列哪几个）
  const gs = [...new Set(rows.filter(r => r.a).map(r => r.a.g))].filter(g => PRICES.city && PRICES.city[g]);
  const cityRows = gs.map(g => `<tr class="avg"><td>${esc(cityName(PRICES.city[g]))}</td><td>${T("整体", "overall")}</td>${cells(PRICES.city[g], "h")}${cells(PRICES.city[g], "u")}</tr>`).join("");
  const head = GEP.en
    ? `<tr><th>Suburb</th><th>ABS statistical area</th><th>Median house<br>${fyText(last)}</th><th>5-year change<br>vs ${fyText(from)}</th><th>Median unit /<br>townhouse ${fyText(last)}</th><th>5-year change<br>vs ${fyText(from)}</th></tr>`
    : `<tr><th>区域</th><th>ABS 统计区</th><th>独立屋中位价<br>${fyText(last)} 年度</th><th>5 年涨跌<br>比 ${fyText(from)}</th><th>联排 / 单元房<br>中位价</th><th>5 年涨跌<br>比 ${fyText(from)}</th></tr>`;
  // 走势图：每个统计区一条线（几个区在同一个统计区时合成一条），颜色按所选区域的顺序固定，最多 6 条
  const seen = new Map();
  rows.forEach(r => { if (r.a) { if (!seen.has(r.code)) seen.set(r.code, { a: r.a, subs: [] }); seen.get(r.code).subs.push(r.s.n); } });
  const all = [...seen.values()], shown = all.slice(0, 6);
  shown.forEach((x, i) => x.color = `var(--s${i + 1})`);
  const kind = state.ui.priceKind === "u" ? "u" : "h";
  const series = shown.map(x => ({ name: x.a.n, color: x.color, v: x.a[kind] })).filter(x => x.v.some(v => v != null));
  const g0 = gs[0], ref = g0 ? { name: T(`${cityName(PRICES.city[g0])}整体`, `${cityName(PRICES.city[g0])} overall`), v: PRICES.city[g0][kind] } : null;
  box.innerHTML = `<hr class="divider"><h3>${T("所选区域房价", "Prices in your suburbs")}</h3>
    <div class="tablewrap"><table class="cmp"><thead>${head}</thead><tbody>${body}${cityRows}</tbody></table></div>
    <div class="pbar"><div class="seg" id="priceKind"><button type="button" data-v="h">${PKIND.h}</button><button type="button" data-v="u">${PKIND.u}</button></div>
      <div class="plegend">${series.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join("")}${ref && ref.v.some(v => v != null) ? `<span><i class="ref"></i>${esc(ref.name)}</span>` : ""}</div></div>
    <div class="pchart" id="priceChart"></div>
    <p class="hint" style="margin-top: 8px">${T(
      `房价是<b>澳洲统计局（ABS）</b>按统计区（SA2，通常是一个区或两三个相邻的区）公布的一年成交中位价，每个财年（7 月到次年 6 月）一个数，最新是 ${fyText(last)} 年度，ABS 每年更新一次。
       中位价受那一年卖掉的是什么房子影响（大小、新旧、地块），只能看大概水平和走势；具体的房子要看附近同类房子的成交价（上面选「已成交（看成交价）」再打开链接）。成交太少的统计区 ABS 不公布（显示 —）。${all.length > 6 ? `图里只画前 6 个统计区。` : ""}`,
      `Prices are <b>ABS</b> median sale prices by statistical area (SA2, usually one suburb or two or three neighbouring suburbs), one figure per financial year (July to June); the latest is ${fyText(last)}, and the ABS updates them once a year.
       A median depends on which homes happened to sell (size, age, land), so use it for the general level and trend; for a particular home, look at recent sales of similar homes nearby (choose "Sold (see prices)" above and open the links). The ABS doesn't publish figures for areas with too few sales (shown as —).${all.length > 6 ? " The chart shows the first 6 areas." : ""}`)}</p>`;
  setSeg($("priceKind"), kind);
  onSeg($("priceKind"), v => { state.ui.priceKind = v; saveState(); renderPrices(); });
  drawPriceChart($("priceChart"), series, ref && ref.v.some(v => v != null) ? ref : null, ys, kind);
}

// 折线图（SVG）：Y 轴是价格，X 轴是财年；鼠标移上去（手机点一下）显示那一年每条线的数字
function drawPriceChart(el, series, ref, ys, kind) {
  if (!series.length) { el.innerHTML = `<p class="hint">${T(`所选区域都没有公布${PKIND[kind]}的中位价。`, `None of your suburbs has a published ${PKIND[kind].toLowerCase()} median.`)}</p>`; return; }
  const W = Math.max(280, Math.round(el.clientWidth || 600)), H = W < 480 ? 210 : 250;
  const lines = ref ? [...series, { ...ref, color: "var(--muted)", ref: true }] : series;
  const vals = lines.flatMap(s => s.v).filter(v => v != null);
  const steps = [50e3, 100e3, 200e3, 250e3, 500e3, 1e6, 2e6, 5e6];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const step = steps.find(st => (Math.ceil(hi / st) - Math.floor(lo / st)) <= 5) || 1e7;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
  const tickText = v => v === 0 ? "0" : GEP.en ? kShort(v) : Math.round(v / 1e4) + "万";
  const labels = W >= 560 && series.length <= 4;   // 线不多、地方够时在线的末端写名字
  const m = { l: 50, r: labels ? 150 : 22, t: 12, b: 26 };
  const n = ys.length, X = i => m.l + (n === 1 ? 0 : i * (W - m.l - m.r) / (n - 1)), Y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const path = v => { let d = "", on = false; v.forEach((y, i) => { if (y == null) { on = false; return; } d += (on ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1); on = true; }); return d; };
  let svg = "";
  for (let v = lo; v <= hi + 1; v += step) svg += `<line class="${v === lo ? "base" : "gl"}" x1="${m.l}" x2="${W - m.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax" x="${m.l - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${tickText(v)}</text>`;
  ys.forEach((y, i) => { svg += `<text class="ax" x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${W < 480 ? `${String(y - 1).slice(2)}-${String(y).slice(2)}` : fyText(y)}</text>`; });
  lines.forEach(s => { svg += `<path class="ln${s.ref ? " ref" : ""}" d="${path(s.v)}" style="stroke:${s.color}"/>`; });
  if (labels) {
    // 末端的名字：按高低排好，太挤时往上下推开
    const ends = series.map(s => { let i = s.v.length - 1; while (i >= 0 && s.v[i] == null) i--; return { s, i, y: Y(s.v[i]) }; }).filter(e => e.i >= 0).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    ends.forEach(e => { const t = e.s.name.length > 22 ? e.s.name.slice(0, 21) + "…" : e.s.name; svg += `<text class="lab" x="${(X(e.i) + 8).toFixed(1)}" y="${(e.y + 4).toFixed(1)}">${esc(t)}</text>`; });
  }
  svg += `<line class="xh" id="pxh" y1="${m.t}" y2="${H - m.b}" x1="-10" x2="-10" visibility="hidden"/>` +
    lines.map((s, i) => `<circle id="pdot${i}" r="4" fill="${s.color}" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>`).join("") +
    `<rect x="${m.l - 10}" y="0" width="${W - m.l - m.r + 20}" height="${H}" fill="transparent"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(T(`${PKIND[kind]}中位价走势`, `${PKIND[kind]} median price trend`))}">${svg}</svg><div class="tip" hidden></div>`;
  const sv = el.querySelector("svg"), tip = el.querySelector(".tip"), xh = sv.querySelector("#pxh");
  const show = e => {
    const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
    const i = Math.max(0, Math.min(n - 1, n === 1 ? 0 : Math.round((x - m.l) / ((W - m.l - m.r) / (n - 1)))));
    xh.setAttribute("x1", X(i)); xh.setAttribute("x2", X(i)); xh.setAttribute("visibility", "visible");
    lines.forEach((s, k) => { const d = sv.querySelector("#pdot" + k), v = s.v[i]; if (v == null) d.setAttribute("visibility", "hidden"); else { d.setAttribute("cx", X(i)); d.setAttribute("cy", Y(v)); d.setAttribute("visibility", "visible"); } });
    const rowsHtml = lines.filter(s => s.v[i] != null).sort((a, b) => b.v[i] - a.v[i])
      .map(s => `<div><i${s.ref ? ` class="ref"` : ` style="background:${s.color}"`}></i>${esc(s.name)}<span class="v">${money(s.v[i])}</span></div>`).join("");
    tip.innerHTML = `<b>${fyText(ys[i])}${T(" 年度", "")}</b>${rowsHtml || `<div>${T("没有公布", "Not published")}</div>`}`;
    tip.hidden = false;
    const px = X(i) * r.width / W, tw = tip.offsetWidth;
    tip.style.left = (px + 14 + tw > r.width ? Math.max(0, px - 14 - tw) : px + 14) + "px";
  };
  sv.addEventListener("pointermove", show);
  sv.addEventListener("pointerdown", show);
  sv.addEventListener("pointerleave", () => { tip.hidden = true; xh.setAttribute("visibility", "hidden"); lines.forEach((s, k) => sv.querySelector("#pdot" + k).setAttribute("visibility", "hidden")); });
}
// ============================================================
//  区域租金（2026-12-07 加入，租房时用）：西澳政府的押金登记（每签一份新租约都要把押金交给政府登记）
//  数据：data/rent/wa_suburbs.json（scripts/update_rent.rb 每天检查，有新的一个月才重算）
//    sub：「区名|邮编」→ [近 12 个月新租约笔数, 周租 10%、20% … 90% 分位数（9 个，中间那个是中位数）, 前 12 个月笔数, 前 12 个月中位数]
//    city：大珀斯（5GPER）等整体的笔数、分位数、前 12 个月，recent = 最近 3 个月每月的中位数
//  押金登记没有房型和卧室数：一个区的数字是公寓、联排、独立屋合在一起的。其他州目前没有按区的租金
// ============================================================
let RENTS = null, rentsState = "loading", rentsLoading = null;
function loadRents() {
  return rentsLoading || (rentsLoading = fetch("data/rent/wa_suburbs.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(j => { RENTS = j && j.sub && j.city ? j : null; rentsState = RENTS ? "ok" : "fail"; return RENTS; }));
}
const RENT_FEW = 20;      // 近一年新租约少于 20 份：只写中位数，标「笔数少，只能参考」
const RENT_CHANGE = 30;   // 两年都有 30 份以上才写「比前一年」
// 一个区的租金（当前州是西澳才有）：{ n, q（10%…90% 九个分位数）, med, np, mp }；没有时 null。exact：只按「区名|邮编」找
function suburbRent(name, pc, exact) {
  if (state.region !== "WA" || !RENTS || !name) return null;
  const n = String(name).toUpperCase().replace(/\s+/g, " ").trim();
  let key = pc && RENTS.sub[n + "|" + pc] ? n + "|" + pc : null;
  if (!key && !exact) key = Object.keys(RENTS.sub).find(x => x.slice(0, x.lastIndexOf("|")) === n) || null;   // 邮编对不上时只按名字
  const v = key && RENTS.sub[key];
  return v ? { n: v[0], q: v.slice(1, 10), med: v[5], np: v[10], mp: v[11] } : null;
}
// 第 p 个百分位（p = 10–90，相邻两个分位数之间按直线插）
const rentQ = (q, p) => { const i = Math.min(8, Math.max(0, p / 10 - 1)), lo = Math.floor(i), hi = Math.min(8, lo + 1); return q[lo] + (q[hi] - q[lo]) * (i - lo); };
const r10 = v => Math.round(v / 10) * 10;
const midHalf = q => `${money(r10(rentQ(q, 25)))}–${money(r10(rentQ(q, 75)))}`;   // 中间一半的新租约在这个范围
// 周租不超过 v 的新租约大约占多少：{ s（0–1）, lt（不到 10%）, gt（90% 以上）}
function shareUnder(q, v) {
  if (v < q[0]) return { s: 0.05, lt: true };
  if (v >= q[8]) return { s: 0.95, gt: true };
  let i = 0;
  while (i < 7 && v >= q[i + 1]) i++;
  const span = q[i + 1] - q[i];
  return { s: (i + 1 + (span > 0 ? (v - q[i]) / span : 0)) / 10 };
}
const shareText = sh => sh.lt ? T("不到 10%", "under 10%") : sh.gt ? T("90% 以上", "over 90%") : T(`约 ${Math.round(sh.s * 20) * 5}%`, `about ${Math.round(sh.s * 20) * 5}%`);
// 两个月份之间：「2025 年 10 月到 2026 年 9 月」/「Oct 2025 – Sep 2026」
function monthSpan(m0, m1) {
  const [y0, n0] = m0.split("-").map(Number), [y1, n1] = m1.split("-").map(Number);
  if (GEP.en) return y0 === y1 ? `${MONTHS_EN[n0 - 1]}–${MONTHS_EN[n1 - 1]} ${y1}` : `${MONTHS_EN[n0 - 1]} ${y0} – ${MONTHS_EN[n1 - 1]} ${y1}`;
  return y0 === y1 ? `${y1} 年 ${n0}–${n1} 月` : `${y0} 年 ${n0} 月到 ${y1} 年 ${n1} 月`;
}
// x 比 y：「高 8%」/「低 8%」/「一样」（英文 "8% higher" 等）
const cmpPct = (x, y) => { const p = Math.round(Math.abs(x / y - 1) * 100); return p === 0 ? T("差不多", "about the same") : x > y ? T(`高 ${p}%`, `${p}% higher`) : T(`低 ${p}%`, `${p}% lower`); };

// 候选房源（或地图上点的位置）的「区域租金」
function rentCheck(c) {
  if ((c.region || state.region) !== "WA") return { level: "info", text: T("按区的租金目前只有西澳", "Rents by suburb are WA only for now"),
    detail: T("西澳政府公开了每一笔新租约的押金登记（有区名），其他州以后再加。全市的租金走势可以看房价页的「租房」。", "The WA Government publishes every new bond lodgement with its suburb; other states will come later. For city-wide rent trends, see the Rent view on the House prices page."),
    links: [{ t: T("房价页「租房」", "House prices · Rent"), u: "houseprices.html#rent" }] };
  if (!RENTS) return rentsState === "fail" ? { level: "err", text: T("区域租金资料没有加载到", "Couldn't load area rents") } : { level: "pending", text: T("查询中…", "Checking…") };
  const r = suburbRent(c.suburb, c.postcode);
  if (!r) return { level: "info", text: T("这个区近一年新租约不到 5 份，没有租金数字", "Fewer than 5 new leases here in the past year, so no rent figure") };
  const span = monthSpan(RENTS.from, RENTS.latest), city = RENTS.city["5GPER"], few = r.n < RENT_FEW;
  const lines = [T(`西澳政府的押金登记：${titleCase(c.suburb)} ${span}新签的租约 ${r.n} 份，周租中位数 ${money(r.med)}。`, `WA Government bond lodgements: ${r.n} new leases in ${titleCase(c.suburb)} in ${span}, median ${money(r.med)} a week.`)];
  lines.push(few ? T("笔数少，只能参考。", "Few leases, so treat it as rough.")
    : T(`中间一半在 ${midHalf(r.q)}；最便宜的一成不到 ${money(r.q[0])}，最贵的一成超过 ${money(r.q[8])}。`, `The middle half were ${midHalf(r.q)}; the cheapest tenth under ${money(r.q[0])}, the dearest tenth over ${money(r.q[8])}.`));
  if (r.mp && r.n >= RENT_CHANGE && r.np >= RENT_CHANGE) lines.push(T(`前 12 个月的中位数 ${money(r.mp)}（${r.np} 份），现在 ${pctText(r.med / r.mp - 1)}。`, `A year earlier the median was ${money(r.mp)} (${r.np} leases): ${pctText(r.med / r.mp - 1)}.`));
  if (city) lines.push(T(`大珀斯整体 ${money(city.q[4])}，这个区${cmpPct(r.med, city.q[4]) === "差不多" ? "和整体差不多" : cmpPct(r.med, city.q[4])}。`, `Greater Perth overall: ${money(city.q[4])}; this suburb is ${cmpPct(r.med, city.q[4])}.`));
  if (c.price) {
    const sh = few ? null : shareUnder(r.q, c.price);
    const cp = cmpPct(c.price, r.med), st = sh ? shareText(sh) : "";
    lines.push(T(`你填的周租 ${money(c.price)}，${cp === "差不多" ? "和这个区的中位数差不多" : "比这个区的中位数" + cp}${sh ? `；这个区${/^\d/.test(st) ? " " : ""}${st}${/%$/.test(st) ? " " : ""}的新租约不超过这个租金` : ""}。`,
                 `Your rent of ${money(c.price)} a week is ${cmpPct(c.price, r.med)} than this suburb's median${sh ? `; ${shareText(sh)} of new leases here were at or below it` : ""}.`.replace("about the same than", "about the same as")));
  }
  lines.push(T("押金登记不分房型和卧室数：公寓、联排、独立屋合在一起算，独立屋和大房子一般比中位数贵。数据比现在晚两三个月。", "Bond data doesn't record the type of home or bedrooms: apartments, townhouses and houses are counted together, so houses and bigger homes usually cost more than the median. The data runs two or three months behind."));
  return { level: "info", text: T(`周租中位数 ${money(r.med)}（近一年 ${r.n} 份新租约${few ? "，笔数少" : ""}）`, `Median ${money(r.med)} a week (${r.n} new leases in the past year${few ? ", few" : ""})`), detail: lines.join("\n") };
}

// 「所选区域对比」下面的区域租金表（租房时代替区域房价）
function renderRents() {
  const box = $("suburbPrices"), subs = state.criteria.suburbs;
  if (!subs.length) { box.innerHTML = ""; return; }
  const title = `<hr class="divider"><h3>${T("所选区域租金", "Rents in your suburbs")}</h3>`;
  if (state.region !== "WA") {
    box.innerHTML = title + `<p class="hint">${T("按区的租金目前只有西澳（西澳政府的押金登记），其他州以后再加。全市的租金走势可以看房价页的「租房」：", "Rents by suburb are WA only for now (WA Government bond lodgements); other states will come later. For city-wide rent trends, see the Rent view on the House prices page: ")}<a href="houseprices.html#rent">${T("去看 →", "open →")}</a></p>`;
    return;
  }
  if (!RENTS) { box.innerHTML = rentsState === "fail" ? title + `<p class="hint">${T("区域租金资料没有加载到。", "Couldn't load area rents.")}</p>` : ""; return; }
  const change = r => r.mp && r.n >= RENT_CHANGE && r.np >= RENT_CHANGE ? pctText(r.med / r.mp - 1) : "—";
  const body = subs.map(s => {
    const r = suburbRent(s.n, s.p);
    return `<tr><td><b>${esc(s.n)}</b></td>` + (!r ? `<td colspan="4">${T("近一年新租约不到 5 份", "Fewer than 5 new leases in the past year")}</td>`
      : `<td class="num">${r.n}${r.n < RENT_FEW ? `<small class="sub">${T("笔数少，只能参考", "few, rough")}</small>` : ""}</td><td class="num"><b>${money(r.med)}</b></td>` +
        `<td class="num">${r.n < RENT_FEW ? "—" : midHalf(r.q)}</td><td class="num">${change(r)}</td>`) + `</tr>`;
  }).join("");
  const city = RENTS.city["5GPER"];
  const cityRow = city ? `<tr class="avg"><td>${T("大珀斯整体", "Greater Perth")}</td><td class="num">${city.n.toLocaleString("en-US")}</td><td class="num">${money(city.q[4])}</td><td class="num">${midHalf(city.q)}</td><td class="num">${city.mp ? pctText(city.q[4] / city.mp - 1) : "—"}</td></tr>` : "";
  const rec = city && (city.recent || []).filter(m => m[1]);
  const head = GEP.en ? `<tr><th>Suburb</th><th>New leases</th><th>Median rent<br>a week</th><th>Middle half</th><th>vs a year<br>earlier</th></tr>`
                      : `<tr><th>区域</th><th>新租约<br>（份）</th><th>周租中位数</th><th>中间一半</th><th>比前一年</th></tr>`;
  box.innerHTML = title + `<div class="tablewrap"><table class="cmp"><thead>${head}</thead><tbody>${body}${cityRow}</tbody></table></div>
    <p class="hint" style="margin-top: 8px">${T(
      `租金来自<b>西澳政府的押金登记</b>（每签一份新租约，押金都要交给政府登记）：${monthSpan(RENTS.from, RENTS.latest)}新签的租约，不含续租。中间一半 = 一半的新租约在这个范围里。
       押金登记<b>不分房型和卧室数</b>：公寓、联排、独立屋合在一起算，所以公寓多的区（例如市中心）中位数偏低；想租独立屋或大房子的，实际价格一般比中位数高。
       数据比现在晚两三个月${rec && rec.length ? `；大珀斯整体最近几个月每月的中位数是 ${rec.map(m => money(m[1])).join("、")}` : ""}。数据：WA Government rental bond lodgements（National Housing Data Exchange，CC BY 4.0）。`,
      `Rents come from <b>WA Government bond lodgements</b> (every new lease's bond is lodged with the government): leases signed in ${monthSpan(RENTS.from, RENTS.latest)}, not renewals. Middle half = half of the new leases fell in this range.
       Bond data <b>doesn't record the type of home or bedrooms</b>: apartments, townhouses and houses are counted together, so suburbs with many apartments (such as the city centre) show lower medians, and houses or bigger homes usually cost more than the median.
       The data runs two or three months behind${rec && rec.length ? `; Greater Perth's monthly medians for the latest months were ${rec.map(m => money(m[1])).join(", ")}` : ""}. Data: WA Government rental bond lodgements (National Housing Data Exchange, CC BY 4.0).`)}</p>`;
}
function renderCompare() { renderCompareTable(); if (isRent()) renderRents(); else renderPrices(); }
function renderCompareTable() {
  const box = $("suburbCompare"), subs = state.criteria.suburbs, nsw = R().crimeBy === "suburb";   // nsw：按区的犯罪统计（新州、维州）
  if (!subs.length || (!CRIME && !SCHOOLS)) { box.innerHTML = ""; return; }
  const avg = CRIME && (nsw ? CRIME.state.rate : CRIME.metro.rate);
  const f2 = v => v == null ? "—" : (+v).toFixed(v < 10 ? 2 : 1);
  const schoolCell = (s, test) => {
    if (!SCHOOLS) return "—";
    const inside = SCHOOLS.schools.filter(x => test(x) && String(x.t || "").toUpperCase() === s.n.toUpperCase());
    const link = x => `<a href="${esc(schoolUrl(x))}" target="_blank" rel="noopener">${esc(shortSchool(x.n))}</a>`;
    if (inside.length) return inside.map(link).join(T("、", ", "));
    const info = SUBURBS.find(x => x.n === s.n && x.p === s.p);
    const near = info && nearestSchools([(info.bbox[0] + info.bbox[2]) / 2, (info.bbox[1] + info.bbox[3]) / 2], test, 1)[0];
    return T("区内没有" + (near ? `（附近：${link(near.s)}，离区中心约 ${kmText(near.d)}）` : ""), "None in the suburb" + (near ? ` (nearby: ${link(near.s)}, about ${kmText(near.d)} from the centre)` : ""));
  };
  if (R().crimeBy === "none") {   // 塔州：警察局没有公布按区的犯罪数据，只比较学校
    box.innerHTML = `<hr class="divider"><h3>${T("所选区域对比", "Your suburbs compared")}</h3>
      <div class="tablewrap"><table class="cmp">
        <thead><tr><th>${T("区域", "Suburb")}</th><th>${T("区内公立小学", "Government primary in suburb")}</th><th>${T("区内公立中学", "Government secondary in suburb")}</th></tr></thead>
        <tbody>${subs.map(s => `<tr><td><b>${esc(s.n)}</b></td><td>${schoolCell(s, isPubP)}</td><td>${schoolCell(s, isPubS)}</td></tr>`).join("")}</tbody>
      </table></div>
      <p class="hint" style="margin-top: 8px">${T(`塔州警察局没有公布按区的犯罪数据，所以这里只比较学校。学校点开是教育部的 ${R().finder.t}，可以查学区。`,
        `Tasmania Police don't publish crime figures by suburb, so only schools are compared here. School links open the department's ${R().finder.t}, where you can check intake areas.`)}</p>`;
    return;
  }
  // 每个区的犯罪数字：西澳是所在警区的，新州是这个区自己的
  const crimeRow = s => {
    if (!CRIME) return null;
    if (nsw) {
      const r = crimeRowSuburb(s.n, s.p);
      if (!r || !r.pop) return null;
      const rate = crimeRates(r);
      return { label: CRIME.unit === "division" ? r.k + T(" 分区", " division") : T("约 ", "about ") + r.pop.toLocaleString(), total: rate.total, burg: rate.burglary_dwelling, cls: crimeClass(crimeIndexOf(rate, avg)),
               note: r.pop < CRIME.small_population ? T("（人口少）", " (few residents)") : "" };
    }
    const name = districtAt(null, s.n), d = name && CRIME.districts[name];
    return d && d.rate ? { label: d.label, total: d.rate.total, burg: d.rate.burglary_dwelling, cls: crimeClass(crimeIndex(d)), note: "" } : null;
  };
  const rows = subs.map(s => {
    const c = crimeRow(s);
    return `<tr><td><b>${esc(s.n)}</b></td>` +
      (c ? `<td>${esc(c.label)}</td><td class="num">${f2(c.total)}</td><td class="num">${f2(c.burg)}</td>` +
           `<td><i style="background:${c.cls.color}"></i>${c.cls.short}${c.note}</td>`
         : `<td colspan="4">${T(nsw ? "查不到这个区的犯罪统计" : "查不到警区", nsw ? "No crime statistics for this suburb" : "No police district found")}</td>`) +
      `<td>${schoolCell(s, isPubP)}</td><td>${schoolCell(s, isPubS)}</td></tr>`;
  }).join("");
  box.innerHTML = `<hr class="divider"><h3>${T("所选区域对比", "Your suburbs compared")}</h3>
    <div class="tablewrap"><table class="cmp">
      <thead>${GEP.en ? `<tr><th>Suburb</th><th>${!nsw ? "Police district" : CRIME && CRIME.unit === "division" ? "Police division" : "Population"}</th><th>All offences<br>per 1,000 / yr</th><th>Home burglary<br>per 1,000 / yr</th><th>vs ${R().avgName}</th><th>Government primary in suburb</th><th>Government secondary in suburb</th></tr>` : `<tr><th>区域</th><th>${!nsw ? "警区" : CRIME && CRIME.unit === "division" ? "警务分区" : "人口"}</th><th>全部罪案<br>每千人 / 年</th><th>入室盗窃<br>每千人 / 年</th><th>跟${R().avgName}比</th><th>区内公立小学</th><th>区内公立中学</th></tr>`}</thead>
      <tbody>${rows}${avg ? `<tr class="avg"><td>${R().avgName}</td><td>${nsw ? T("全州", "whole state") : T("8 个警区", "8 districts")}</td><td class="num">${f2(avg.total)}</td><td class="num">${f2(avg.burglary_dwelling)}</td><td></td><td></td><td></td></tr>` : ""}</tbody>
    </table></div>
    <p class="hint" style="margin-top: 8px">${!CRIME ? "" : CRIME.unit === "division"
      ? T(`犯罪率是所在<b>警务分区</b>的数字（${CRIME.period.from} 至 ${CRIME.period.to}），昆州警察局不公布每个区自己的数字，所以同一分区的区数字一样。`,
          `Crime figures are for the <b>police division</b> (${GEP.fmt.month(CRIME.period.from)} to ${GEP.fmt.month(CRIME.period.to)}); Queensland Police don't publish figures for each suburb, so suburbs in one division show the same numbers.`)
      : nsw
      ? T(`犯罪率是每个区自己的数字（${CRIME.period.from} 至 ${CRIME.period.to}，按案发地点），有商业中心、火车站的区会偏高。`,
          `Crime figures are for each suburb (${GEP.fmt.month(CRIME.period.from)} to ${GEP.fmt.month(CRIME.period.to)}, by where offences happen); suburbs with shopping centres or train stations show higher rates.`)
      : T(`犯罪率是所在<b>警区</b>的数字（${CRIME.period.from} 至 ${CRIME.period.to}），西澳警察局不公布每个区自己的数字，所以同一警区的区数字一样。`,
          `Crime figures are for the <b>police district</b> (${GEP.fmt.month(CRIME.period.from)} to ${GEP.fmt.month(CRIME.period.to)}); WA Police don't publish figures for each suburb, so suburbs in one district show the same numbers.`)}
      ${!nsw ? T("学校点开是教育部的学校资料页，可以核对学区。", "School links open the department's school profile, where you can check intake areas.") : state.region === "NSW" ? T("学校点开是学校网站；学区要看候选房源的具体地址。", "School links open the school's website; zones depend on the exact address of each shortlisted home.") : T(`学校点开是 ${R().finder.t}；学区要看候选房源的具体地址。`, `School links open ${R().finder.t}; zones depend on the exact address of each shortlisted home.`)}</p>`;
}
// 把输入的名字加到目标学校：先找名字完全一样的，找不到就找唯一一所以它开头的
function addTarget(text) {
  const inp = $("schoolInput"), t = String(text || "").trim().toUpperCase();
  if (!t || !SCHOOLS) return false;
  const pool = SCHOOLS.schools.filter(s => isPubP(s) || isPubS(s));
  let hit = pool.filter(s => s.n.toUpperCase() === t);
  if (!hit.length) hit = pool.filter(s => s.n.toUpperCase().startsWith(t));
  if (hit.length !== 1) {
    const selective = !hit.length && SCHOOLS.schools.some(s => fullySelective(s) && s.n.toUpperCase().startsWith(t));
    inp.setCustomValidity(hit.length ? T("有好几所学校以这个名字开头，请从下拉提示里选一所", "Several schools start with this name; please pick one from the suggestions")
      : selective ? T("这是精英中学，按考试录取，没有学区，不能设为目标学校", "This is a selective school: entry is by exam and it has no zone, so it can't be a target school") : T("没找到这所公立学校", "Couldn't find this government school"));
    inp.reportValidity(); return false;
  }
  inp.setCustomValidity("");
  if (!state.criteria.targets.some(x => x.c === hit[0].c)) state.criteria.targets.push({ c: hit[0].c, n: hit[0].n });
  inp.value = "";
  return true;
}

const domainSlug = s => s.n.toLowerCase().replace(/'/g, "").replace(/\s+/g, "-") + `-${R().slug}-` + s.p;
// 租房（mode = "rent"）：Domain 的 /rent/，价格是每周租金；可以养宠物、带家具 = features=petsallowed,furnished，
// 排除已交订金 = excludedeposittaken=1（2026-12-07 在 Domain 网站上核对过，筛选面板里这几项都显示已选）
function domainUrl(k) {
  const p = [], rent = k.mode === "rent";
  p.push("suburb=" + k.suburbs.map(domainSlug).join(","));
  if (k.types.length) p.push("ptype=" + k.types.map(t => DOMAIN_TYPE[t]).join(","));
  if (k.beds) p.push(`bedrooms=${k.beds}-any`);
  if (k.baths) p.push(`bathrooms=${k.baths}-any`);
  if (k.cars) p.push(`carspaces=${k.cars}-any`);
  if (k.minPrice || k.maxPrice) p.push(`price=${k.minPrice || 0}-${k.maxPrice || "any"}`);
  if (!rent && (k.minLand || k.maxLand)) p.push(`landsize=${k.minLand || 0}-${k.maxLand || "any"}`);
  if (!rent && k.build !== "all") p.push("establishedtype=" + k.build);
  if (k.keywords.trim()) p.push("keywords=" + encodeURIComponent(k.keywords.trim()));
  if (rent) { const f = [k.pets && "petsallowed", k.furnished && "furnished"].filter(Boolean); if (f.length) p.push("features=" + f.join(",")); }
  if (k.excludeOffer && k.mode === "buy") p.push("excludeunderoffer=1");
  if (k.excludeOffer && rent) p.push("excludedeposittaken=1");
  if (!k.nearby) p.push("ssubs=0");
  return (rent ? "https://www.domain.com.au/rent/?" : k.mode === "sold" ? "https://www.domain.com.au/sold-listings/?" : "https://www.domain.com.au/sale/?") + p.join("&");
}
// realestate.com.au 在 Claude 的浏览器里打不开，租房的格式（/rent/、misc=ex-deposit-taken）和买房的一样是按公开资料写的，没能实际测试
function reaUrl(k, s) {
  const parts = [];
  if (k.types.length) parts.push("property-" + k.types.map(t => REA_TYPE[t]).join("-"));
  if (k.beds) parts.push(`with-${k.beds}-bedrooms`);
  if (k.minPrice || k.maxPrice) parts.push(`between-${k.minPrice || 0}-${k.maxPrice || "any"}`);
  parts.push("in-" + s.n.toLowerCase().replace(/\s+/g, "+") + `,+${R().slug}+` + s.p);
  const q = ["source=refinement"];
  if (k.baths) q.push("numBaths=" + k.baths);
  if (k.cars) q.push("numParkingSpaces=" + k.cars);
  if (k.excludeOffer && k.mode === "buy") q.push("misc=ex-under-contract");
  if (k.excludeOffer && k.mode === "rent") q.push("misc=ex-deposit-taken");
  q.push("includeSurrounding=" + (k.nearby ? "true" : "false"));
  if (k.keywords.trim()) q.push("keywords=" + encodeURIComponent(k.keywords.trim()));
  return `https://www.realestate.com.au/${k.mode === "rent" ? "rent" : k.mode === "sold" ? "sold" : "buy"}/${parts.join("-")}/list-1?${q.join("&")}`;
}
function renderLinks() {
  const k = state.criteria, box = $("searchLinks");
  if (!k.suburbs.length) {
    box.innerHTML = `<span class="btn primary" aria-disabled="true">${T("在 Domain 查看", "View on Domain")} ↗</span><span class="btn" aria-disabled="true">${T("在 realestate.com.au 查看", "View on realestate.com.au")} ↗</span>`;
    $("searchHint").textContent = T("先在上面添加至少一个区域。", "Add at least one suburb above first.");
    return;
  }
  box.innerHTML =
    `<a class="btn primary" href="${esc(domainUrl(k))}" target="_blank" rel="noopener">${T("在 Domain 查看", "View on Domain")}${k.suburbs.length > 1 ? T(`（${k.suburbs.length} 个区域）`, ` (${k.suburbs.length} suburbs)`) : ""} ↗</a>` +
    k.suburbs.map(s => `<a class="btn" href="${esc(reaUrl(k, s))}" target="_blank" rel="noopener">realestate.com.au · ${esc(s.n)} ↗</a>`).join("") +
    k.suburbs.map(s => `<a class="btn small" href="https://www.domain.com.au/suburb-profile/${domainSlug(s)}" target="_blank" rel="noopener">${esc(s.n)} ${T("区域资料", "suburb profile")} ↗</a>`).join("");
  const rent = k.mode === "rent", pt = v => rent ? rentLabel(v) : wan(v);
  const bits = [rent ? T("出租", "For rent") : k.mode === "sold" ? T("已成交", "Sold") : T("在售", "For sale"), k.suburbs.map(s => s.n).join(T("、", ", ")) + (k.nearby ? T("（含附近）", " (and surrounding)") : "")];
  if (k.types.length) bits.push(k.types.map(t => TYPES[t]).join("/"));
  if (k.minPrice && k.maxPrice) bits.push(`${pt(k.minPrice)}–${pt(k.maxPrice)}`);
  else if (k.maxPrice) bits.push(T(pt(k.maxPrice) + "以内", "up to " + pt(k.maxPrice)));
  else if (k.minPrice) bits.push(T(pt(k.minPrice) + "以上", "from " + pt(k.minPrice)));
  if (k.beds) bits.push(T(`${k.beds} 卧以上`, `${k.beds}+ bed`));
  if (k.baths) bits.push(T(`${k.baths} 浴以上`, `${k.baths}+ bath`));
  if (k.cars) bits.push(T(`${k.cars} 车位以上`, `${k.cars}+ car`));
  if (!rent && (k.minLand || k.maxLand)) bits.push(T(`土地 ${k.minLand || 0}–${k.maxLand || "不限"} m²`, `land ${k.minLand || 0}–${k.maxLand || "any"} m²`));
  if (!rent && k.build !== "all") bits.push(k.build === "new" ? T("新房", "new") : T("二手", "established"));
  if (rent && k.pets) bits.push(T("可以养宠物", "pets allowed"));
  if (rent && k.furnished) bits.push(T("带家具", "furnished"));
  if (k.excludeOffer && k.mode === "buy") bits.push(T("排除已有买家", "excluding under offer"));
  if (k.excludeOffer && rent) bits.push(T("排除已交订金", "excluding deposit taken"));
  $("searchHint").textContent = T("条件：", "Criteria: ") + bits.join(" · ") + (rent
    ? T("。realestate.com.au 的链接每个区域一个，不含「可以养宠物」「带家具」，需要在网站上再选。", ". realestate.com.au links are one per suburb and don't include pets allowed or furnished, so set those on the site.")
    : T("。realestate.com.au 的链接每个区域一个，不含土地面积和新旧条件，需要在网站上再选。", ". realestate.com.au links are one per suburb and don't include land size or new/established, so set those on the site."));
}

// ============================================================
//  按预算找区（2026-12-07 加入）和候选房源的综合分
//  · 区的价格用「区域房价」（ABS 按统计区的年度中位价，最新是 2024-25 年度），这个数已经旧了：按首府的 ABS 每季成交中位价
//    （data/prices.csv，房价页也用它）从那个财年到最近两个季度涨跌了多少，每个区都乘同一个比例，粗略推到现在（页面上写明是估计）
//  · 综合分（0–100）= 勾选的几项的加权平均，每项 0–100 分（SUB），没有数据的项不算（也不当 0 分）
//  · 区一级没有洪水、山火、风水（要具体地址）；学校只看远近；西澳的犯罪率只到警区（8 个），所以这一项只算一半
//  · 每项怎么给分也写在页面的说明里（renderBudget 最后、renderScoreHow），改规则时两处一起改
// ============================================================
let ABSQ = null;   // 首府的 ABS 每季成交中位价：{ "5GPER": { h: [["2026-Q3", 938000, "p"], …], u: […] }, … }（"p" = 初步数字）
async function loadAbsQuarterly() {
  try {
    const text = await fetch("data/prices.csv", { cache: "no-store" }).then(r => r.ok ? r.text() : "");
    const out = {};
    for (const line of text.split("\n").slice(1)) {
      // DATAFLOW, MEASURE（3 = 独立屋、4 = 联排 / 单元房）, REGION, FREQ, TIME_PERIOD, OBS_VALUE（千澳元）, UNIT_MEASURE, UNIT_MULT, OBS_STATUS
      const f = line.trim().split(",");
      if (f.length < 6 || f[3] !== "Q" || (f[1] !== "3" && f[1] !== "4")) continue;
      const v = Number(f[5]);
      if (!(v > 0)) continue;
      const g = out[f[2]] || (out[f[2]] = { h: [], u: [] });
      g[f[1] === "3" ? "h" : "u"].push([f[4], v * 1000, f[8] || ""]);
    }
    for (const g of Object.values(out)) for (const k of ["h", "u"]) g[k].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    ABSQ = Object.keys(out).length ? out : null;
  } catch (e) { ABSQ = null; }
}
const CAPITAL_GCCSA = { 1: "1GSYD", 2: "2GMEL", 3: "3GBRI", 4: "4GADE", 5: "5GPER", 6: "6GHOB" };   // 统计区代码第一位（州）→ 首府
const fyQuarters = y => [`${y - 1}-Q3`, `${y - 1}-Q4`, `${y}-Q1`, `${y}-Q2`];   // 财年 2025 = 2024 年 7 月到 2025 年 6 月
const nowFactors = new Map();
// 某个财年（year）的区域房价推到现在要乘多少：首府那个财年四个季度中位价的平均 → 最近两个季度的平均。
// 没有比那个财年新的季度数字时返回 null（不调整）。州里首府以外的地区没有季度数字，也按首府的比例（更粗略）
function nowFactor(g, kind, year) {
  const cap = CAPITAL_GCCSA[String(g || "").charAt(0)], key = `${cap}|${kind}|${year}`;
  if (nowFactors.has(key)) return nowFactors.get(key);
  let out = null;
  const q = ABSQ && cap && ABSQ[cap] && ABSQ[cap][kind];
  if (q && q.length >= 2) {
    const fq = fyQuarters(year), fy = fq.map(p => (q.find(r => r[0] === p) || [])[1]).filter(v => v > 0), last = q.slice(-2);
    if (fy.length >= 3 && last[0][0] > fq[3]) {
      const from = fy.reduce((s, v) => s + v, 0) / fy.length, to = (last[0][1] + last[1][1]) / 2;
      out = { f: to / from, from, to, q0: last[0][0], q1: last[1][0], cap, prelim: last[1][2] === "p" };
    }
  }
  if (ABSQ) nowFactors.set(key, out);   // 季度数字还没下载完时不记
  return out;
}
// 统计区 a 某种房子（h / u）：最新一年的中位价（areaStat 的结果）+ 估计现在的中位价 now、用的比例 nf
function areaNow(a, kind) {
  const st = areaStat(a, kind);
  if (!st) return null;
  const nf = nowFactor(a.g, kind, st.year);
  return { ...st, nf, now: nf ? Math.round(st.price * nf.f / 1000) * 1000 : st.price };
}
// 两个季度合起来是哪几个月：2026-Q2、2026-Q3 → 「2026 年 4–9 月」/「Apr–Sep 2026」
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function quarterSpan(q0, q1) {
  const [y0, n0] = q0.split("-Q").map(Number), [y1, n1] = q1.split("-Q").map(Number), m0 = n0 * 3 - 2, m1 = n1 * 3;
  if (GEP.en) return y0 === y1 ? `${MONTHS_EN[m0 - 1]}–${MONTHS_EN[m1 - 1]} ${y1}` : `${MONTHS_EN[m0 - 1]} ${y0} – ${MONTHS_EN[m1 - 1]} ${y1}`;
  return y0 === y1 ? `${y1} 年 ${m0}–${m1} 月` : `${y0} 年 ${m0} 月到 ${y1} 年 ${m1} 月`;
}
// 「按 ABS 每季成交中位价，大珀斯独立屋从 2024-25 年度（平均 $817,500）到 2026 年 4–9 月（$979,000）涨了 20%」（没有句号）
function nowFactorText(nf, kind, year) {
  const city = PRICES && PRICES.city && PRICES.city[nf.cap], name = city ? cityName(city) : nf.cap, ch = Math.round((nf.f - 1) * 100);
  const move = ch === 0 ? T("差不多", "about the same") : T(`${ch > 0 ? "涨" : "跌"}了 ${Math.abs(ch)}%`, `${ch > 0 ? "up" : "down"} ${Math.abs(ch)}%`);
  return T(`按 ABS 每季成交中位价，${name}${PKIND[kind]}从 ${fyText(year)} 年度（平均 ${money(nf.from)}）到 ${quarterSpan(nf.q0, nf.q1)}（${money(nf.to)}${nf.prelim ? "，最近一季是初步数字" : ""}）${move}`,
           `ABS quarterly medians for ${name} ${PKIND[kind].toLowerCase()} went from ${money(nf.from)} on average in ${fyText(year)} to ${money(nf.to)} in ${quarterSpan(nf.q0, nf.q1)}${nf.prelim ? " (the latest quarter is preliminary)" : ""}: ${move}`);
}

// 各首府市中心（GPO 一带，[经度, 纬度]）；far = 离市中心多远算 0 分（公里）
const CBD = { WA: { pt: [115.8605, -31.9523], far: 50 }, NSW: { pt: [151.2070, -33.8688], far: 60 }, VIC: { pt: [144.9631, -37.8136], far: 60 },
              QLD: { pt: [153.0251, -27.4698], far: 50 }, SA: { pt: [138.6007, -34.9285], far: 40 }, TAS: { pt: [147.3272, -42.8821], far: 25 } };
const clamp100 = x => Math.max(0, Math.min(100, Math.round(x)));
// 每一项 0–100 分
const SUB = {
  room: r => r <= 0.75 ? 100 : r <= 1 ? clamp100(100 - (r - 0.75) / 0.25 * 60) : clamp100(40 - (r - 1) / 0.1 * 40),   // 中位价 ÷ 预算：75% 以下 100 分，正好等于预算 40 分，贵 10% 0 分
  dist: (km, region) => clamp100(100 * (1 - Math.log(Math.max(km, 5) / 5) / Math.log(CBD[region].far / 5))),   // 5 公里内 100 分，far 以外 0 分（按对数：近处差几公里影响更大）
  crime: idx => clamp100(100 * (1.5 - idx)),   // 跟平均一样 50 分，低一半 100 分，高一半 0 分
  school: (p, s) => Math.round((clamp100(100 * (2.5 - p) / 2) + clamp100(100 * (5 - s) / 4)) / 2),   // 小学 0.5 公里内 100、2.5 公里以外 0；中学 1 公里内 100、5 公里以外 0；两个平均
  growth: (g, cg) => clamp100(50 + ((1 + g) / (1 + cg) - 1) * 100),   // 5 年涨幅跟首府整体一样 50 分，多涨一半（整体 +60%、这里 +140%）100 分
  sales: n => clamp100(100 * Math.log(Math.max(n || 0, 20) / 20) / Math.log(15)),   // 一年成交 20 宗以下 0 分，300 宗以上 100 分
  value: r => clamp100(50 + (1 - r) * 150),   // 要价 ÷ 估计中位价：一样 50 分，低三分之一 100 分，高三分之一 0 分
};
// 综合分可以选算哪几项：A = 按预算找区，B = 候选房源；on = 默认算不算。选择存在 state.ui.scoreA / scoreB
const FACTORS_A = [
  { id: "room", name: T("预算富余", "Budget headroom"), on: true },
  { id: "dist", name: T("离市中心近", "Close to the city"), on: true },
  { id: "crime", name: T("治安", "Low crime"), on: true },
  { id: "school", name: T("公立中小学近", "Near government schools"), on: true },
  { id: "growth", name: T("5 年涨幅", "5-year growth"), on: true },
  { id: "sales", name: T("成交多（选择多）", "More sales (more choice)"), on: false },
];
const FACTORS_B = [
  { id: "risk", name: T("风险检查", "Risk checks"), on: true },
  { id: "crime", name: T("治安", "Low crime"), on: true },
  { id: "school", name: T("学校近", "Near schools"), on: true },
  { id: "dist", name: T("离市中心近", "Close to the city"), on: true },
  { id: "fs", name: T("风水", "Feng shui"), on: true },
  { id: "value", name: T("要价比区中位价", "Price vs area median"), on: true },
  { id: "growth", name: T("区域 5 年涨幅", "Area 5-year growth"), on: false },
];
function factorsOn(list, key) {
  const saved = state.ui[key];
  return new Set(Array.isArray(saved) ? saved : list.filter(f => f.on).map(f => f.id));
}
// 这一项在这个州没有数据（塔州没有犯罪数据；风水模块没加载到）：勾选框灰掉
const factorNA = id => (id === "crime" && R().crimeBy === "none") || (id === "fs" && !FS_READY);
function factorBoxes(list, on) {
  return list.map(f => {
    const na = factorNA(f.id), why = f.id === "crime" ? T("这个州没有按区的犯罪数据", "No crime figures by suburb in this state") : T("风水模块没有加载到", "The feng shui module didn't load");
    return `<label class="check${na ? " na" : ""}"${na ? ` title="${esc(why)}"` : ""}><input type="checkbox" data-factor="${f.id}"${on.has(f.id) && !na ? " checked" : ""}${na ? " disabled" : ""}> ${f.name}</label>`;
  }).join("");
}
// 存勾选的项；这个州没有数据（灰掉）的项保留原来的选择，换到别的州时不会被关掉
function saveFactors(list, key, box) {
  const prev = factorsOn(list, key), checked = new Set([...box.querySelectorAll("input[data-factor]")].filter(x => x.checked).map(x => x.dataset.factor));
  return list.filter(f => factorNA(f.id) ? prev.has(f.id) : checked.has(f.id)).map(f => f.id);
}
// parts：[{ id, s（0–100）, w（权重）}]，没有数据的项不放进来
const weighted = parts => { const w = parts.reduce((t, p) => t + p.w, 0); return w ? Math.round(parts.reduce((t, p) => t + p.s * p.w, 0) / w) : null; };
const crimeWeight = region => REGIONS[region].crimeBy === "district" ? 0.5 : 1;   // 西澳只公布到警区（珀斯 8 个），同一警区的区一样：只算一半

// 一个区不随预算变的资料：区中心（区范围的中点）离市中心多远、最近的普通公立小学和中学、犯罪率。用到时才算，每个州记一份
function suburbFacts(s) {
  const d = DATA[state.region] || {}, cache = d.facts || (d.facts = new Map()), key = s.n + "|" + s.p;
  if (cache.has(key)) return cache.get(key);
  const pt = [(s.bbox[0] + s.bbox[2]) / 2, (s.bbox[1] + s.bbox[3]) / 2], f = { pt, km: distKm(pt, CBD[state.region].pt) };
  if (SCHOOLS) {
    const pubs = d.pubSchools || (d.pubSchools = { p: SCHOOLS.schools.filter(isPubP), s: SCHOOLS.schools.filter(isPubS) });
    const nearest = list => { let best = null; for (const x of list) { const dd = distKm(pt, [x.lon, x.lat]); if (!best || dd < best.d) best = { s: x, d: dd }; } return best; };
    f.p = nearest(pubs.p); f.s = nearest(pubs.s);
  }
  if (CRIME && R().crimeBy === "district") {   // 西澳：区所在的警区
    const name = ((POLICE && POLICE.suburbs[s.n.toUpperCase()]) || {}).d || districtAt(pt, null), dd = name && CRIME.districts[name];
    if (dd && dd.rate) f.crime = { idx: crimeIndex(dd), where: dd.label + T(" 警区", " police district") };
  } else if (CRIME && R().crimeBy === "suburb") {   // 其他州：这个区自己的（昆州是警务分区）；人口太少的不算
    const r = crimeRowSuburb(s.n, s.p), div = CRIME.unit === "division";
    if (r && r.pop && (div || r.pop >= CRIME.small_population)) {
      const idx = crimeIndexOf(crimeRates(r), CRIME.state.rate);
      if (isFinite(idx)) f.crime = { idx, where: div ? r.k + T(" 警务分区", " police division") : "" };
    }
  }
  cache.set(key, f);
  return f;
}
// 看哪种房子的中位价：自己选过就用选的；没选过按 ① 的房型（只选了公寓 / 联排 / villa 时看联排 / 单元房）
function budgetKind() {
  const k = state.criteria;
  if (k.budgetKind === "h" || k.budgetKind === "u") return k.budgetKind;
  return k.types.length && k.types.every(t => t === "unit" || t === "townhouse" || t === "villa") ? "u" : "h";
}
const BUDGET_QUICK = [500000, 600000, 700000, 800000, 1000000, 1500000];
const budgetShown = { in: 10, near: 5 };   // 各显示几个（「再显示」加 10；换预算、房型、范围、州时恢复）
const resetBudgetShown = () => { budgetShown.in = 10; budgetShown.near = 5; };
let budgetHowOpen = false;   // 「价格和综合分怎么算」打开着（重画时保持）
function renderBudget() {
  if (isRent()) return renderRentBudget();
  budgetRows(true);
  const k = state.criteria, budget = k.maxPrice || 0, kind = budgetKind(), other = kind === "h" ? "u" : "h", on = factorsOn(FACTORS_A, "scoreA");
  $("budgetQuick").innerHTML = BUDGET_QUICK.map(v => `<button type="button" data-v="${v}" aria-pressed="${v === budget}">${GEP.en ? kShort(v) : wan(v)}</button>`).join("");
  $("budgetInput").placeholder = T("其他金额，如 75万", "Other, e.g. 750k");
  if (document.activeElement !== $("budgetInput")) $("budgetInput").value = budget && !BUDGET_QUICK.includes(budget) ? (GEP.en ? kShort(budget) : wan(budget).replace(/\s/g, "")) : "";
  setSeg($("budgetKind"), kind);
  $("budgetFactors").innerHTML = factorBoxes(FACTORS_A, on);
  const box = $("budgetList"), all = !!state.ui.budgetAll;
  const cityCodes = PRICES && PRICES.city ? Object.keys(PRICES.city) : [];
  const capG = cityCodes.find(g => g.charAt(1) === "G"), restG = cityCodes.find(g => g.charAt(1) === "R");
  const capName = capG ? cityName(PRICES.city[capG]) : "", restName = restG ? cityName(PRICES.city[restG]) : T("州内其他地区", "the rest of the state");
  $("budgetAllText").textContent = capG ? T(`也看${restName}（默认只看${capName}）`, `Include ${restName} (normally only ${capName})`) : T("也看州内其他地区", "Include the rest of the state");
  $("budgetAll").checked = all;
  if (!PRICES || !capG || !SUBURBS.length) { box.innerHTML = `<p class="bsum">${T("区域房价资料没有加载到，暂时不能按预算找区。", "Area prices didn't load, so suburbs can't be listed by budget right now.")}</p>`; return; }
  if (!budget) { box.innerHTML = `<p class="bsum">${T("先选一个预算（上面的按钮，或者在 ① 的「价格」里选最高价）。", "Pick a budget first (the buttons above, or the maximum price in ①).")}</p>`; return; }

  // 每个区（所在统计区的）估计中位价；几个区在同一个统计区时价格一样
  const rows = [];
  for (const s of SUBURBS) {
    const w = PRICES.sub[s.n.toUpperCase().replace(/\s+/g, " ").trim() + "|" + s.p], a = w && PRICES.sa2[w[0][0]];
    if (!a || (!all && a.g !== capG)) continue;
    const an = areaNow(a, kind);
    if (an) rows.push({ s, a, an, share: w[0][1] });
  }
  const inB = rows.filter(r => r.an.now <= budget), near = rows.filter(r => r.an.now > budget && r.an.now <= budget * 1.1);
  const cheapest = !inB.length && !near.length ? rows.slice().sort((a, b) => a.an.now - b.an.now).slice(0, 10) : [];
  const score = r => {
    const f = suburbFacts(r.s), cs = PRICES.city[r.a.g] && areaStat(PRICES.city[r.a.g], kind), parts = [];
    if (on.has("room")) parts.push({ id: "room", s: SUB.room(r.an.now / budget), w: 1 });
    if (on.has("dist")) parts.push({ id: "dist", s: SUB.dist(f.km, state.region), w: 1 });
    if (on.has("crime") && f.crime) parts.push({ id: "crime", s: SUB.crime(f.crime.idx), w: crimeWeight(state.region) });
    if (on.has("school") && f.p && f.s) parts.push({ id: "school", s: SUB.school(f.p.d, f.s.d), w: 1 });
    if (on.has("growth") && r.an.change != null && cs && cs.change != null) parts.push({ id: "growth", s: SUB.growth(r.an.change, cs.change), w: 1 });
    if (on.has("sales") && r.an.count != null) parts.push({ id: "sales", s: SUB.sales(r.an.count), w: 1 });
    Object.assign(r, { f, cs, parts, score: weighted(parts) });
  };
  [...inB, ...near, ...cheapest].forEach(score);
  const byScore = (a, b) => ((b.score ?? -1) - (a.score ?? -1)) || a.an.now - b.an.now || a.s.n.localeCompare(b.s.n);
  inB.sort(byScore); near.sort(byScore);

  const names = Object.fromEntries(FACTORS_A.map(f => [f.id, f.name]));
  const typesFor = k.types.length ? k.types : kind === "h" ? ["house"] : ["unit", "townhouse", "villa"];   // 链接里的房型：① 选了就用 ① 的
  const item = (r, i, inBudget) => {
    const s = r.s, f = r.f, an = r.an, one = { ...k, suburbs: [{ n: s.n, p: s.p }], maxPrice: budget, types: typesFor };
    const added = k.suburbs.some(x => x.n === s.n && x.p === s.p), over = Math.max(1, Math.round((an.now / budget - 1) * 100));
    const tag = inBudget ? `<span class="tag ok">${T("预算内", "Within budget")}</span>` : an.now > budget ? `<span class="tag near">${T(`贵 ${over}%`, `${over}% over`)}</span>` : "";
    const facts = [T(`离市中心 ${kmText(f.km)}`, `${kmText(f.km)} from the city centre`)];
    if (f.crime) { const cls = crimeClass(f.crime.idx); facts.push(T(`犯罪率${cls.short}${f.crime.where ? `（${f.crime.where}）` : ""}`, `crime ${cls.short.toLowerCase()}${f.crime.where ? ` (${f.crime.where})` : ""}`)); }
    if (f.p && f.s) facts.push(T(`公立小学 ${shortSchool(f.p.s.n)} ${kmText(f.p.d)}、中学 ${shortSchool(f.s.s.n)} ${kmText(f.s.d)}`, `government primary ${shortSchool(f.p.s.n)} ${kmText(f.p.d)}, secondary ${shortSchool(f.s.s.n)} ${kmText(f.s.d)}`));
    if (an.change != null) facts.push(T(`5 年 ${pctText(an.change)}${r.cs && r.cs.change != null ? `（${cityName(PRICES.city[r.a.g])} ${pctText(r.cs.change)}）` : ""}`,
                                         `5 years ${pctText(an.change)}${r.cs && r.cs.change != null ? ` (${cityName(PRICES.city[r.a.g])} ${pctText(r.cs.change)})` : ""}`));
    if (an.count != null) facts.push(T(`${fyText(an.year)} 年度成交 ${an.count} 宗${an.count < 20 ? "（少，中位价不太准）" : ""}`, `${an.count} sales in ${fyText(an.year)}${an.count < 20 ? " (few, so the median is rough)" : ""}`));
    const fy = `<span class="nw">${fyText(an.year)}</span>`;
    const price = (an.nf ? T(`估计现在中位价 <b>${wan(an.now)}</b>（${fy} 年度 ${wan(an.price)}）`, `Median about <b>${kShort(an.now)}</b> now (${kShort(an.price)} in ${fy})`)
                         : T(`中位价 <b>${wan(an.price)}</b>（${fy} 年度）`, `Median <b>${kShort(an.price)}</b> (${fy})`)) +
      (r.a.n.toUpperCase() !== s.n.toUpperCase() ? T(` · 按统计区「${esc(r.a.n)}」${r.share < 90 ? `（这个区约 ${r.share}% 在里面）` : ""}`, ` · for the ABS area "${esc(r.a.n)}"${r.share < 90 ? ` (about ${r.share}% of the suburb)` : ""}`) : "");
    return `<li class="bsub"><div class="bs-head"><span class="no">${i + 1}</span><b>${esc(s.n)}</b><span class="pc">${esc(s.p)}</span>${tag}` +
      `<span class="bs-score">${r.score != null ? `${r.score}<small>${T(" 分", " / 100")}</small>` : ""}</span></div>` +
      `<div class="bs-price">${price}</div><div class="bs-facts">${esc(facts.join(" · "))}</div>` +
      (r.parts.length ? `<div class="bs-parts">${T("分项：", "Breakdown: ")}${esc(r.parts.map(p => `${names[p.id]} ${p.s}${p.w < 1 ? T("（算一半）", " (half weight)") : ""}`).join(" · "))}</div>` : "") +
      `<div class="bs-act"><button class="btn small" type="button" data-add-n="${esc(s.n)}" data-add-p="${esc(s.p)}"${added ? " disabled" : ""}>${added ? T("✓ 已在所选区域", "✓ In your suburbs") : T("＋ 加入所选区域", "+ Add to your suburbs")}</button>` +
      `<a class="btn small" href="${esc(domainUrl(one))}" target="_blank" rel="noopener">Domain ↗</a>` +
      `<a class="btn small" href="${esc(reaUrl(one, one.suburbs[0]))}" target="_blank" rel="noopener">realestate ↗</a></div></li>`;
  };
  const list = (arr, key, inBudget) => !arr.length ? "" : `<ol class="blist">${arr.slice(0, budgetShown[key]).map((r, i) => item(r, i, inBudget)).join("")}</ol>` +
    (arr.length > budgetShown[key] ? `<button class="btn small bmore" type="button" data-more="${key}">${T(`再显示 ${Math.min(10, arr.length - budgetShown[key])} 个（还有 ${arr.length - budgetShown[key]} 个）`, `Show ${Math.min(10, arr.length - budgetShown[key])} more (${arr.length - budgetShown[key]} left)`)}</button>` : "");
  const place = all ? T(`${capName}和${restName}`, `${capName} and ${restName}`) : capName;
  const head = T(`预算 <b>${wan(budget)}</b> · ${PKIND[kind]}：`, `Budget <b>${kShort(budget)}</b> · ${PKIND[kind].toLowerCase()}: `);
  let html;
  if (!rows.length) html = `<p class="bsum">${head}${T("这里没有区域房价资料。", "no area prices here.")}</p>`;
  else if (inB.length) html = `<p class="bsum">${head}${T(`${place}有 <b>${inB.length}</b> 个区的中位价（估计现在）在预算内${near.length ? `，另外 ${near.length} 个区差一点（贵不到 10%）` : ""}。按综合分从高到低：`,
      `<b>${inB.length}</b> suburb${inB.length === 1 ? "" : "s"} in ${place} ${inB.length === 1 ? "has" : "have"} a median (estimated for now) within budget${near.length ? `, and ${near.length} more ${near.length === 1 ? "is" : "are"} close (less than 10% over)` : ""}. Highest overall score first:`)}</p>` +
      list(inB, "in", true) +
      (near.length ? `<h3>${T("差一点的区（中位价比预算贵不到 10%）", "Close to budget (median less than 10% over)")}</h3><p class="hint">${T("中位价是一半成交比它便宜：这些区里比较小、比较旧的房子可能在预算内。", "Half of all sales are below the median, so smaller or older homes in these suburbs may still fit your budget.")}</p>` + list(near, "near", false) : "");
  else if (near.length) html = `<p class="bsum">${head}${T(`${place}没有区的中位价（估计现在）在预算内；${near.length} 个区差一点（贵不到 10%），这些区里比较小、比较旧的房子可能买得到：`,
      `no suburb in ${place} has a median (estimated for now) within budget, but ${near.length} ${near.length === 1 ? "is" : "are"} close (less than 10% over), where smaller or older homes may fit:`)}</p>` + list(near, "near", false);
  else html = `<p class="bsum">${head}${T(`${place}没有区的中位价（估计现在）在 ${wan(budget)}以内，最便宜的也要约 ${wan(cheapest[0].an.now)}。中位价是一半成交比它便宜，所以这些区里比较小、比较旧的房子还可能买得到；也可以换看${PKIND[other]}。最便宜的 ${cheapest.length} 个区：`,
      `no suburb in ${place} has a median (estimated for now) within ${kShort(budget)}; the cheapest is about ${kShort(cheapest[0].an.now)}. Half of all sales are below the median, so smaller or older homes there may still fit; or try ${PKIND[other].toLowerCase()}. The ${cheapest.length} cheapest suburbs:`)}</p>` +
      `<ol class="blist">${cheapest.map((r, i) => item(r, i, false)).join("")}</ol>`;

  // 说明：价格怎么估计、每项怎么给分、区一级看不到什么
  const lastYear = PRICES.years[PRICES.years.length - 1], nf = nowFactor(capG, kind, lastYear), far = CBD[state.region].far, wa = R().crimeBy === "district", tas = R().crimeBy === "none";
  const how = GEP.en ? [
    `Prices: the ABS publishes one median sale price a year for each statistical area (SA2, usually one suburb or two or three neighbouring suburbs); the latest is ${fyText(lastYear)}. ` +
      (nf ? `Prices have moved since: ${nowFactorText(nf, kind, lastYear)}. Every suburb is multiplied by the same ratio to estimate today's level, so it's only a rough guide (suburbs move differently).` : "The quarterly figures didn't load, so the yearly medians are shown as they are.") +
      (all ? ` The rest of the state has no quarterly figures and uses ${capName}'s ratio, which is rougher still.` : ""),
    "Within budget = the estimated median is no more than your budget. Half of all sales are below the median, so about half the homes in a within-budget suburb fit, and smaller or older homes in the close ones may too. Check actual listings and recent sales on Domain or realestate.com.au.",
    `The overall score (0–100) averages the boxes you tick, each scored 0–100; items without data are left out. Budget headroom: a median at 75% of your budget or less scores 100, exactly your budget 40, 10% over 0. ` +
      `Close to the city: straight-line distance from the middle of the suburb to the city centre, 5 km or less 100, ${far} km or more 0. ` +
      (tas ? "Low crime: Tasmania has no crime figures by suburb, so it isn't counted. " : `Low crime: the same as the ${R().avgName} scores 50, half the rate 100, 1.5 times the rate 0${wa ? "; WA Police only publish figures for 8 Perth districts, so suburbs in a district share one figure and this item counts half" : ""}. `) +
      "Near government schools: the nearest ordinary government primary (0.5 km or less 100, 2.5 km or more 0) and secondary (1 km or less 100, 5 km or more 0); this says nothing about how good a school is, and zones depend on the exact address. " +
      `5-year growth: compared with ${capName} as a whole${all ? ` (suburbs in ${restName} with ${restName} as a whole)` : ""}, the same scores 50 and half as much again 100; past growth doesn't promise future growth. More sales: 20 or fewer a year 0, 300 or more 100 (bigger areas have more sales).`,
    "Not visible at suburb level: flood, bushfire, strata, noise and feng shui need an exact address (add a home to the ③ shortlist and they're checked automatically), and nothing here sees the homes themselves. The middle of a suburb is the middle of its bounding box, so oddly shaped suburbs are off a little, and in the country one price covers a large area."
  ] : [
    `价格：澳洲统计局（ABS）按统计区（SA2，通常是一个区或两三个相邻的区）每年公布一个成交中位价，最新是 ${fyText(lastYear)} 年度。` +
      (nf ? `之后房价变了：${nowFactorText(nf, kind, lastYear)}，所以每个区都乘同一个比例，粗略推到现在（只是估计，各区涨跌不一样）。` : "季度数字没有加载到，现在显示的是原来的年度中位价。") +
      (all ? `${restName}没有季度数字，也按${capName}的比例推算，更粗略。` : ""),
    "预算内 = 估计中位价不超过预算。中位价是一半成交比它便宜：预算内的区大约一半房子在预算内，「差一点」的区里比较小、比较旧的房子也可能买得到。具体的价格去 Domain / realestate 看在售和最近成交。",
    `综合分（0–100）是勾选的几项的平均，每项 0–100 分，没有数据的项不算。预算富余：中位价是预算的 75% 以下 100 分，正好等于预算 40 分，贵 10% 0 分。` +
      `离市中心近：区中心到市中心的直线距离，5 公里内 100 分，${far} 公里以外 0 分。` +
      (tas ? "治安：塔州没有按区的犯罪数据，不算。" : `治安：犯罪率跟${R().avgName}一样 50 分，低一半 100 分，高一半 0 分${wa ? "；西澳警方只公布到警区（珀斯 8 个），同一警区的区数字一样，所以这一项只算一半" : ""}。`) +
      "公立中小学近：区中心到最近的普通公立小学（0.5 公里内 100 分，2.5 公里以外 0 分）和中学（1 公里内 100 分，5 公里以外 0 分），只看远近，看不出学校好坏；学区要看具体地址。" +
      `5 年涨幅：跟${capName}整体比${all ? `（${restName}的区跟${restName}整体比）` : ""}，一样 50 分，多涨一半 100 分；过去涨得多不代表以后也涨。成交多：一年成交 20 宗以下 0 分，300 宗以上 100 分（统计区越大成交越多）。`,
    "区一级看不到的：洪水、山火、strata、噪音、风水要有具体地址才查得到（把房子加进 ③ 候选清单会自动查），也看不到房子本身。区中心按区范围的中点算，形状不规则的区会有点偏差；乡下的大统计区一个价格代表很大一片。"
  ];
  html += `<details class="explain"${budgetHowOpen ? " open" : ""}><summary>${T("价格和综合分怎么算", "How prices and scores are worked out")}</summary><ul class="notes">${how.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>`;
  box.innerHTML = html;
}
// ---------- 按周租找区（2026-12-07 加入，租房时代替「按预算找区」）----------
// 每个区用最近 12 个月新租约的周租（西澳政府的押金登记，见「区域租金」）：中位数不超过预算 = 预算内，贵不到 10% = 差一点
const BUDGET_QUICK_RENT = [500, 600, 700, 750, 800, 850, 900, 1000];
const FACTORS_R = [
  { id: "room", name: T("预算内的房子多", "More homes within budget"), on: true },
  { id: "dist", name: T("离市中心近", "Close to the city"), on: true },
  { id: "crime", name: T("治安", "Low crime"), on: true },
  { id: "school", name: T("公立中小学近", "Near government schools"), on: true },
  { id: "leases", name: T("新租约多（选择多）", "More new leases (more choice)"), on: false },
];
const leaseScore = n => clamp100(100 * Math.log(Math.max(n || 0, 20) / 20) / Math.log(25));   // 一年新租约 20 份以下 0 分，500 份以上 100 分
// 「综合分看」「范围」两行：租房时只有西澳有按区的租金，其他州没有列表，这两行藏起来
const budgetRows = show => { for (const id of ["budgetFactors", "budgetAll"]) $(id).closest(".row").style.display = show ? "" : "none"; };
function renderRentBudget() {
  budgetRows(state.region === "WA");
  const k = state.criteria, budget = k.maxPrice || 0, on = factorsOn(FACTORS_R, "scoreR");
  $("budgetQuick").innerHTML = BUDGET_QUICK_RENT.map(v => `<button type="button" data-v="${v}" aria-pressed="${v === budget}">$${v.toLocaleString("en-US")}</button>`).join("");
  $("budgetInput").placeholder = T("其他金额，如 650", "Other, e.g. 650");
  if (document.activeElement !== $("budgetInput")) $("budgetInput").value = budget && !BUDGET_QUICK_RENT.includes(budget) ? String(budget) : "";
  $("budgetFactors").innerHTML = factorBoxes(FACTORS_R, on);
  const box = $("budgetList"), all = !!state.ui.budgetAll;
  // 范围和「按预算找区」一样：默认只看首府（大珀斯），勾选后也看州内其他地区（区域名单里属于西澳其他地区的乡镇）
  const cityCodes = PRICES && PRICES.city ? Object.keys(PRICES.city) : [];
  const capG = cityCodes.find(g => g.charAt(1) === "G"), restG = cityCodes.find(g => g.charAt(1) === "R");
  const capName = capG ? cityName(PRICES.city[capG]) : T("首府", "the capital"), restName = restG ? cityName(PRICES.city[restG]) : T("州内其他地区", "the rest of the state");
  $("budgetAllText").textContent = capG ? T(`也看${restName}（默认只看${capName}）`, `Include ${restName} (normally only ${capName})`) : T("也看州内其他地区", "Include the rest of the state");
  $("budgetAll").checked = all;
  if (state.region !== "WA") {
    box.innerHTML = `<p class="bsum">${T(`按区的租金目前只有西澳（来自西澳政府的押金登记），其他州以后再加。现在可以先用上面的按钮设好每周租金，① 的 Domain / realestate 链接会按这个租金搜；${capName}整体的租金走势在房价页的「租房」：`,
      `Rents by suburb are WA only for now (from WA Government bond lodgements); other states will come later. You can still set a weekly rent with the buttons above, and the Domain and realestate links in ① will search at that rent. ${capName}'s overall rent trend is in the Rent view on the House prices page: `)}<a href="houseprices.html#rent">${T("去看 →", "open →")}</a></p>`;
    return;
  }
  if (!RENTS) { box.innerHTML = `<p class="bsum">${rentsState === "fail" ? T("区域租金资料没有加载到，暂时不能按周租找区。", "Area rents didn't load, so suburbs can't be listed by rent right now.") : T("正在加载区域租金…", "Loading area rents…")}</p>`; return; }
  if (!budget) { box.innerHTML = `<p class="bsum">${T("先选每周能付多少租金（上面的按钮，或者在 ① 的「每周租金」里选最高）。", "Pick how much you can pay a week first (the buttons above, or the maximum rent in ①).")}</p>`; return; }

  const rows = [];
  for (const s of SUBURBS) {
    const r = suburbRent(s.n, s.p, true); if (!r) continue;
    const w = PRICES && PRICES.sub && PRICES.sub[s.n.toUpperCase().replace(/\s+/g, " ").trim() + "|" + s.p], a = w && PRICES.sa2[w[0][0]];
    if (!all && capG && a && a.g !== capG) continue;
    rows.push({ s, r });
  }
  const inB = rows.filter(x => x.r.med <= budget), near = rows.filter(x => x.r.med > budget && x.r.med <= budget * 1.1);
  const cheapest = !inB.length && !near.length ? rows.slice().sort((a, b) => a.r.med - b.r.med).slice(0, 10) : [];
  const score = x => {
    const f = suburbFacts(x.s), sh = shareUnder(x.r.q, budget), parts = [];
    if (on.has("room")) parts.push({ id: "room", s: sh.lt ? 0 : sh.gt ? 100 : clamp100(sh.s * 100), w: 1 });
    if (on.has("dist")) parts.push({ id: "dist", s: SUB.dist(f.km, state.region), w: 1 });
    if (on.has("crime") && f.crime) parts.push({ id: "crime", s: SUB.crime(f.crime.idx), w: crimeWeight(state.region) });
    if (on.has("school") && f.p && f.s) parts.push({ id: "school", s: SUB.school(f.p.d, f.s.d), w: 1 });
    if (on.has("leases")) parts.push({ id: "leases", s: leaseScore(x.r.n), w: 1 });
    Object.assign(x, { f, sh, parts, score: weighted(parts) });
  };
  [...inB, ...near, ...cheapest].forEach(score);
  const byScore = (a, b) => ((b.score ?? -1) - (a.score ?? -1)) || a.r.med - b.r.med || a.s.n.localeCompare(b.s.n);
  inB.sort(byScore); near.sort(byScore);

  const names = Object.fromEntries(FACTORS_R.map(f => [f.id, f.name]));
  const item = (x, i, inBudget) => {
    const s = x.s, f = x.f, r = x.r, one = { ...k, suburbs: [{ n: s.n, p: s.p }], maxPrice: budget };
    const added = k.suburbs.some(y => y.n === s.n && y.p === s.p), over = Math.max(1, Math.round((r.med / budget - 1) * 100)), few = r.n < RENT_FEW;
    const tag = inBudget ? `<span class="tag ok">${T("预算内", "Within budget")}</span>` : r.med > budget ? `<span class="tag near">${T(`贵 ${over}%`, `${over}% over`)}</span>` : "";
    const facts = [T(`离市中心 ${kmText(f.km)}`, `${kmText(f.km)} from the city centre`)];
    if (f.crime) { const cls = crimeClass(f.crime.idx); facts.push(T(`犯罪率${cls.short}${f.crime.where ? `（${f.crime.where}）` : ""}`, `crime ${cls.short.toLowerCase()}${f.crime.where ? ` (${f.crime.where})` : ""}`)); }
    if (f.p && f.s) facts.push(T(`公立小学 ${shortSchool(f.p.s.n)} ${kmText(f.p.d)}、中学 ${shortSchool(f.s.s.n)} ${kmText(f.s.d)}`, `government primary ${shortSchool(f.p.s.n)} ${kmText(f.p.d)}, secondary ${shortSchool(f.s.s.n)} ${kmText(f.s.d)}`));
    facts.push(T(`一年新租约 ${r.n} 份`, `${r.n} new leases a year`));
    if (r.mp && r.n >= RENT_CHANGE && r.np >= RENT_CHANGE) facts.push(T(`比前一年 ${pctText(r.med / r.mp - 1)}`, `${pctText(r.med / r.mp - 1)} on a year earlier`));
    const price = T(`周租中位数 <b>${money(r.med)}</b>`, `Median rent <b>${money(r.med)}</b> a week`) +
      (few ? T("（新租约少，只能参考）", " (few leases, so rough)")
           : T(` · 中间一半 ${midHalf(r.q)} · <b>${shareText(x.sh)}</b>${/%$/.test(shareText(x.sh)) ? " " : ""}在预算内`, ` · middle half ${midHalf(r.q)} · <b>${shareText(x.sh)}</b> within budget`));
    return `<li class="bsub"><div class="bs-head"><span class="no">${i + 1}</span><b>${esc(s.n)}</b><span class="pc">${esc(s.p)}</span>${tag}` +
      `<span class="bs-score">${x.score != null ? `${x.score}<small>${T(" 分", " / 100")}</small>` : ""}</span></div>` +
      `<div class="bs-price">${price}</div><div class="bs-facts">${esc(facts.join(" · "))}</div>` +
      (x.parts.length ? `<div class="bs-parts">${T("分项：", "Breakdown: ")}${esc(x.parts.map(p => `${names[p.id]} ${p.s}${p.w < 1 ? T("（算一半）", " (half weight)") : ""}`).join(" · "))}</div>` : "") +
      `<div class="bs-act"><button class="btn small" type="button" data-add-n="${esc(s.n)}" data-add-p="${esc(s.p)}"${added ? " disabled" : ""}>${added ? T("✓ 已在所选区域", "✓ In your suburbs") : T("＋ 加入所选区域", "+ Add to your suburbs")}</button>` +
      `<a class="btn small" href="${esc(domainUrl(one))}" target="_blank" rel="noopener">Domain ↗</a>` +
      `<a class="btn small" href="${esc(reaUrl(one, one.suburbs[0]))}" target="_blank" rel="noopener">realestate ↗</a></div></li>`;
  };
  const list = (arr, key, inBudget) => !arr.length ? "" : `<ol class="blist">${arr.slice(0, budgetShown[key]).map((x, i) => item(x, i, inBudget)).join("")}</ol>` +
    (arr.length > budgetShown[key] ? `<button class="btn small bmore" type="button" data-more="${key}">${T(`再显示 ${Math.min(10, arr.length - budgetShown[key])} 个（还有 ${arr.length - budgetShown[key]} 个）`, `Show ${Math.min(10, arr.length - budgetShown[key])} more (${arr.length - budgetShown[key]} left)`)}</button>` : "");
  const place = all ? T(`${capName}和${restName}`, `${capName} and ${restName}`) : capName;
  const head = T(`每周 <b>${money(budget)}</b>：`, `<b>${money(budget)}</b> a week: `);
  const typeNote = T("（租金不分房型：独立屋一般比中位数贵）", " (rents mix all types of home: houses usually cost more than the median)");
  let html;
  if (!rows.length) html = `<p class="bsum">${head}${T("这里没有区域租金资料。", "no area rents here.")}</p>`;
  else if (inB.length) html = `<p class="bsum">${head}${T(`${place}有 <b>${inB.length}</b> 个区最近一年新租约的周租中位数在预算内${near.length ? `，另外 ${near.length} 个区差一点（贵不到 10%）` : ""}${typeNote}。按综合分从高到低：`,
      `<b>${inB.length}</b> suburb${inB.length === 1 ? "" : "s"} in ${place} had a median rent on new leases within budget over the past year${near.length ? `, and ${near.length} more ${near.length === 1 ? "was" : "were"} close (less than 10% over)` : ""}${typeNote}. Highest overall score first:`)}</p>` +
      list(inB, "in", true) +
      (near.length ? `<h3>${T("差一点的区（中位数比预算贵不到 10%）", "Close to budget (median less than 10% over)")}</h3><p class="hint">${T("中位数是一半新租约比它便宜：这些区里比较小、比较旧的房子可能在预算内。", "Half of the new leases were below the median, so smaller or older homes in these suburbs may still fit your budget.")}</p>` + list(near, "near", false) : "");
  else if (near.length) html = `<p class="bsum">${head}${T(`${place}没有区的周租中位数在预算内；${near.length} 个区差一点（贵不到 10%），这些区里比较小、比较旧的房子可能租得到${typeNote}：`,
      `no suburb in ${place} had a median rent within budget, but ${near.length} ${near.length === 1 ? "was" : "were"} close (less than 10% over), where smaller or older homes may fit${typeNote}:`)}</p>` + list(near, "near", false);
  else html = `<p class="bsum">${head}${T(`${place}没有区的周租中位数在 ${money(budget)} 以内，最便宜的也要约 ${money(cheapest[0].r.med)}。中位数是一半新租约比它便宜，所以这些区里比较小、比较旧的房子还可能租得到。最便宜的 ${cheapest.length} 个区：`,
      `no suburb in ${place} had a median rent within ${money(budget)}; the cheapest was about ${money(cheapest[0].r.med)}. Half of the new leases were below the median, so smaller or older homes there may still fit. The ${cheapest.length} cheapest suburbs:`)}</p>` +
      `<ol class="blist">${cheapest.map((x, i) => item(x, i, false)).join("")}</ol>`;

  // 说明：租金从哪来、每项怎么给分、区一级看不到什么
  const city = RENTS.city["5GPER"], rec = city ? (city.recent || []).filter(m => m[1]) : [], far = CBD[state.region].far, span = monthSpan(RENTS.from, RENTS.latest);
  const how = GEP.en ? [
    `Rents: the WA Government's bond lodgements (every new lease's bond is lodged with the government), by suburb, for leases signed in ${span}, not renewals. The data runs two or three months behind` +
      (rec.length && city ? `; Greater Perth's monthly medians for the latest months were ${rec.map(m => money(m[1])).join(", ")} against ${money(city.q[4])} for the whole 12 months, so today's rents may be a little higher than shown.` : "."),
    "Bond data doesn't record the type of home or bedrooms: each suburb's figures mix apartments, townhouses and houses, so suburbs with many apartments (such as the city centre) show lower medians. If you want a house or a bigger home, expect to pay more than the median; the Domain and realestate buttons search with the type and bedrooms you chose in ①.",
    `Within budget = the median is no more than your budget (at least half the new leases cost that or less); close = the median is less than 10% over. Suburbs with fewer than ${RENT_FEW} new leases in the year only show the median, which is rough; suburbs with fewer than 5 aren't listed.`,
    `The overall score (0–100) averages the boxes you tick, each scored 0–100; items without data are left out. More homes within budget: the share of new leases at or below your budget (70% scores 70). Close to the city: straight-line distance from the middle of the suburb to the city centre, 5 km or less 100, ${far} km or more 0. ` +
      `Low crime: the same as the ${R().avgName} scores 50, half the rate 100, 1.5 times the rate 0; WA Police only publish figures for 8 Perth districts, so suburbs in a district share one figure and this item counts half. ` +
      "Near government schools: the nearest ordinary government primary (0.5 km or less 100, 2.5 km or more 0) and secondary (1 km or less 100, 5 km or more 0); this says nothing about how good a school is. More new leases: 20 or fewer a year 0, 500 or more 100 (bigger suburbs and ones with many apartments have more).",
    "Not visible at suburb level: flood, bushfire, noise and feng shui need an exact address (add a home to the ③ shortlist and they're checked automatically), and nothing here sees the homes themselves. The middle of a suburb is the middle of its bounding box, so oddly shaped suburbs are off a little.",
    "Data: WA Government rental bond lodgements (National Housing Data Exchange, CC BY 4.0)."
  ] : [
    `租金：西澳政府的押金登记（每签一份新租约，押金都要交给政府登记），按区算 ${span}新签的租约，不含续租。数据比现在晚两三个月` +
      (rec.length && city ? `；大珀斯整体最近几个月每月的中位数是 ${rec.map(m => money(m[1])).join("、")}，12 个月合起来是 ${money(city.q[4])}，所以现在的租金可能比这里写的高一点。` : "。"),
    "押金登记不分房型和卧室数：一个区的数字是公寓、联排、独立屋合在一起的，所以公寓多的区（例如市中心）中位数偏低；想租独立屋或大房子的，实际价格一般比中位数高。每个区的 Domain / realestate 按钮会按你在 ① 选的房型、卧室数去搜。",
    `预算内 = 中位数不超过预算（至少一半的新租约不超过这个租金）；差一点 = 中位数比预算贵不到 10%。一年新租约少于 ${RENT_FEW} 份的区只写中位数，只能参考；少于 5 份的区不列。`,
    `综合分（0–100）是勾选的几项的平均，每项 0–100 分，没有数据的项不算。预算内的房子多：新租约里周租不超过预算的比例（70% 就是 70 分）。离市中心近：区中心到市中心的直线距离，5 公里内 100 分，${far} 公里以外 0 分。` +
      `治安：犯罪率跟${R().avgName}一样 50 分，低一半 100 分，高一半 0 分；西澳警方只公布到警区（珀斯 8 个），同一警区的区数字一样，所以这一项只算一半。` +
      "公立中小学近：区中心到最近的普通公立小学（0.5 公里内 100 分，2.5 公里以外 0 分）和中学（1 公里内 100 分，5 公里以外 0 分），只看远近，看不出学校好坏。新租约多：一年 20 份以下 0 分，500 份以上 100 分（大的区、公寓多的区新租约多）。",
    "区一级看不到的：洪水、山火、噪音、风水要有具体地址才查得到（把房子加进 ③ 候选清单会自动查），也看不到房子本身。区中心按区范围的中点算，形状不规则的区会有点偏差。",
    "数据：WA Government rental bond lodgements（National Housing Data Exchange，CC BY 4.0）。"
  ];
  html += `<details class="explain"${budgetHowOpen ? " open" : ""}><summary>${T("租金和综合分怎么算", "How rents and scores are worked out")}</summary><ul class="notes">${how.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>`;
  box.innerHTML = html;
}
function setBudget(v) {
  const k = state.criteria;
  k.maxPrice = v;
  if (v && k.minPrice > v) k.minPrice = 0;   // 清空预算（v = 0）时不动 ① 的最低价
  resetBudgetShown();
  criteriaChanged();
}
function wireBudget() {
  $("budgetQuick").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) setBudget(Number(b.dataset.v)); });
  $("budgetInput").addEventListener("input", e => e.target.setCustomValidity(""));
  $("budgetInput").addEventListener("change", e => {
    const t = e.target, rent = isRent(), v = rent ? parseRent(t.value) : parseMoney(t.value);
    t.setCustomValidity("");
    if (!t.value.trim()) { if (state.criteria.maxPrice) setBudget(0); return; }
    const bad = rent ? (v == null ? T("看不懂这个金额，例如 650", "Couldn't read that amount; try 650")
                                  : v < 100 || v > 5000 ? T("每周租金要在 $100 到 $5,000 之间", "The weekly rent needs to be between $100 and $5,000") : "")
      : v == null ? T("看不懂这个金额，例如 75万、750k 或 750000", "Couldn't read that amount; try 750k or 750000")
      : v < 50000 || v > 50000000 ? T("预算要在 5 万到 5000 万之间", "The budget needs to be between $50k and $50M") : "";
    if (bad) { t.setCustomValidity(bad); t.reportValidity(); return; }
    setBudget(v);
  });
  $("budgetInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });   // 离开输入框时触发 change
  onSeg($("budgetKind"), v => { state.criteria.budgetKind = v; resetBudgetShown(); saveState(); renderBudget(); });
  $("budgetFactors").addEventListener("change", () => {
    if (isRent()) state.ui.scoreR = saveFactors(FACTORS_R, "scoreR", $("budgetFactors"));
    else state.ui.scoreA = saveFactors(FACTORS_A, "scoreA", $("budgetFactors"));
    saveState(); renderBudget();
  });
  $("budgetAll").addEventListener("change", e => { state.ui.budgetAll = e.target.checked; resetBudgetShown(); saveState(); renderBudget(); });
  $("budgetList").addEventListener("click", e => {
    const add = e.target.closest("button[data-add-n]");
    if (add) {
      const n = add.dataset.addN, p = add.dataset.addP;
      if (!state.criteria.suburbs.some(x => x.n === n && x.p === p)) state.criteria.suburbs.push({ n, p });
      criteriaChanged({ suburbs: true });
      return;
    }
    const more = e.target.closest("button[data-more]");
    if (more) { budgetShown[more.dataset.more] += 10; renderBudget(); }
  });
  $("budgetList").addEventListener("toggle", e => { if (e.target.matches("details.explain")) budgetHowOpen = e.target.open; }, true);
}

// ---------- 候选房源的综合分 ----------
const RISK_MAIN = new Set(["flood", "fire"]);   // 洪水、山火：「风险」扣 40、「注意」扣 20；其他检查「风险」扣 20、「注意」扣 8
const RISK_SKIP = new Set(["strata", "area"]);   // strata、面积是喜好，不当风险
// 候选房源所在统计区、看哪种房子（和「区域房价」那一项一样：填了公寓 / 联排 / villa 先看联排 / 单元房）
function candArea(c) {
  if (!PRICES) return null;
  const w = suburbAreas(c.suburb, c.postcode), code = c.sa2 && PRICES.sa2[c.sa2] ? c.sa2 : w && w[0][0], a = code && PRICES.sa2[code];
  if (!a) return null;
  for (const kind of ["unit", "townhouse", "villa"].includes(c.type) ? ["u", "h"] : ["h", "u"]) { const an = areaNow(a, kind); if (an) return { a, kind, an }; }
  return null;
}
// { score（0–100，没有任何一项有数据时是 null）, parts, over（比预算贵多少，0.05 = 5%；没填价格或没设预算时是 null）}
// 租房的候选房源（2026-12-07 加入）：没有「要价比区中位价」「区域 5 年涨幅」，换成「周租比区中位数」（只有西澳有按区的租金）
const FACTORS_BR = [
  { id: "risk", name: T("风险检查", "Risk checks"), on: true },
  { id: "crime", name: T("治安", "Low crime"), on: true },
  { id: "school", name: T("学校近", "Near schools"), on: true },
  { id: "dist", name: T("离市中心近", "Close to the city"), on: true },
  { id: "fs", name: T("风水", "Feng shui"), on: true },
  { id: "value", name: T("周租比区中位数", "Rent vs area median"), on: true },
];
const candFactors = () => isRent() ? [FACTORS_BR, "scoreBR"] : [FACTORS_B, "scoreB"];
function candScore(c) {
  const [list, key] = candFactors(), on = factorsOn(list, key), region = c.region || state.region, parts = [], k = state.criteria;
  if (on.has("risk") && c.checks) {
    let minus = 0;
    const hits = [];
    for (const d of activeChecks()) {
      if (d.live || RISK_SKIP.has(d.id)) continue;
      const r = c.checks[d.id];
      if (!r || (r.level !== "bad" && r.level !== "warn")) continue;
      const p = r.level === "bad" ? (RISK_MAIN.has(d.id) ? 40 : 20) : (RISK_MAIN.has(d.id) ? 20 : 8);
      minus += p; hits.push(`${d.name} −${p}`);
    }
    parts.push({ id: "risk", s: clamp100(100 - minus), w: 1, note: hits.join(T("、", ", ")) });
  }
  if (on.has("crime") && !factorNA("crime")) { const f = crimeCheck(c).flag; if (f != null && isFinite(f)) parts.push({ id: "crime", s: SUB.crime(f), w: crimeWeight(region) }); }
  if (on.has("school")) { const f = schoolCheck(c).flag; if (f && f.p != null && f.s != null) parts.push({ id: "school", s: SUB.school(f.p, f.s), w: 1 }); }
  if (on.has("dist") && c.pt) parts.push({ id: "dist", s: SUB.dist(distKm(c.pt, CBD[region].pt), region), w: 1 });
  if (on.has("fs") && FS_READY && c.fengshui && c.fengshui.fs && isFinite(c.fengshui.fs.std)) parts.push({ id: "fs", s: clamp100(c.fengshui.fs.std), w: 1 });
  if (isRent()) {
    const rr = on.has("value") && c.price ? suburbRent(c.suburb, c.postcode) : null;
    if (rr) {
      const r = c.price / rr.med, pct = Math.abs(Math.round((r - 1) * 100));
      parts.push({ id: "value", s: SUB.value(r), w: 1, note: pct === 0 ? T("差不多", "about the same") : T(`${r < 1 ? "低" : "高"} ${pct}%`, `${pct}% ${r < 1 ? "below" : "above"}`) });
    }
    return { score: weighted(parts), parts, over: c.price > 0 && k.maxPrice ? c.price / k.maxPrice - 1 : null };
  }
  const ca = on.has("value") || on.has("growth") ? candArea(c) : null;
  if (on.has("value") && ca && c.price) {
    const r = c.price / ca.an.now, pct = Math.abs(Math.round((r - 1) * 100));
    parts.push({ id: "value", s: SUB.value(r), w: 1, note: pct === 0 ? T("差不多", "about the same") : T(`${r < 1 ? "低" : "高"} ${pct}%`, `${pct}% ${r < 1 ? "below" : "above"}`) });
  }
  if (on.has("growth") && ca && ca.an.change != null) {
    const cs = PRICES.city[ca.a.g] && areaStat(PRICES.city[ca.a.g], ca.kind);
    if (cs && cs.change != null) parts.push({ id: "growth", s: SUB.growth(ca.an.change, cs.change), w: 1 });
  }
  return { score: weighted(parts), parts, over: c.price > 0 && k.maxPrice ? c.price / k.maxPrice - 1 : null };
}
// 卡片上的一行：综合分 72 · 超预算 6% · 风险检查 80（洪水 −20）· 治安 63（算一半）· …
function scoreLine(sc) {
  const over = sc.over != null && sc.over > 0;
  if (sc.score == null && !over) return "";
  const names = Object.fromEntries(candFactors()[0].map(f => [f.id, f.name]));
  const bits = sc.parts.map(p => `${names[p.id]} ${p.s}` + [p.w < 1 ? T("算一半", "half weight") : "", p.note || ""].filter(Boolean).map(t => T(`（${t}）`, ` (${t})`)).join(""));
  return `<div class="scoreline">${sc.score != null ? `<b>${T("综合分", "Overall score")} ${sc.score}</b>` : ""}` +
    (over ? ` · <span class="over">${T(`超预算 ${Math.max(1, Math.round(sc.over * 100))}%`, `${Math.max(1, Math.round(sc.over * 100))}% over budget`)}</span>` : "") +
    (bits.length ? `<span class="parts"> · ${esc(bits.join(" · "))}</span>` : "") + `</div>`;
}
// ③ 上方「综合分算哪几项、怎么算」：勾选框和说明（换州时重画：塔州没有犯罪数据）
function renderScoreHow() {
  const [list, key] = candFactors(), rent = isRent();
  $("scoreFactors").innerHTML = factorBoxes(list, factorsOn(list, key));
  const wa = R().crimeBy === "district", tas = R().crimeBy === "none", far = CBD[state.region].far;
  $("scoreHowText").textContent = T(
    `综合分（0–100）是勾选的几项的平均，每项 0–100 分，没有数据的项不算（例如还没填${rent ? "租金" : "价格"}、风水还在查）。风险检查从 100 分往下扣：洪水、山火「风险」扣 40、「注意」扣 20，其他检查「风险」扣 20、「注意」扣 8（strata、面积是喜好，不算）。` +
      (tas ? "治安：塔州没有按区的犯罪数据，不算。" : `治安：犯罪率跟${R().avgName}一样 50 分，低一半 100 分，高一半 0 分${wa ? "（西澳只公布到警区，只算一半）" : ""}。`) +
      `学校近：最近的${R().zones ? "学区" : "普通"}公立小学 0.5 公里内 100 分、2.5 公里以外 0 分，中学 1 公里内 100 分、5 公里以外 0 分。离市中心近：5 公里内 100 分，${far} 公里以外 0 分。风水：「不对调」的风水分（和「按风水分」排序一样）。` +
      (rent ? "周租比区中位数：跟这个区近一年新租约的周租中位数（见「区域租金」，目前只有西澳）一样 50 分，低三分之一 100 分，高三分之一 0 分；便宜可能是更划算，也可能是房子更小、更旧（区的中位数不分房型）。"
            : "要价比区中位价：跟所在统计区的估计中位价（见「区域房价」）一样 50 分，低三分之一 100 分，高三分之一 0 分；便宜可能是更划算，也可能是房子更小、更旧。区域 5 年涨幅：跟首府整体比（首府以外的房子跟州内其他地区整体比）。") +
      `按综合分排序时，超预算的排在最后，没填${rent ? "租金" : "价格"}的排在它们前面。综合分只是帮你排个先后，看不到房子本身、装修、室内和邻居。`,
    `The overall score (0–100) averages the boxes you tick, each scored 0–100; items without data are left out (for example no ${rent ? "rent" : "price"} yet, or feng shui still checking). Risk checks start at 100: flood or bushfire "Risk" takes off 40 and "Note" 20; other checks take off 20 for "Risk" and 8 for "Note" (strata and area are preferences, not risks). ` +
      (tas ? "Low crime: Tasmania has no crime figures by suburb, so it isn't counted. " : `Low crime: the same as the ${R().avgName} scores 50, half the rate 100, 1.5 times the rate 0${wa ? " (WA Police only publish district figures, so it counts half)" : ""}. `) +
      `Near schools: the nearest ${R().zones ? "zoned" : "ordinary"} government primary scores 100 within 0.5 km and 0 beyond 2.5 km; secondary 100 within 1 km and 0 beyond 5 km. Close to the city: 100 within 5 km, 0 beyond ${far} km. Feng shui: the standard (not flipped) feng shui score, as in the feng shui sort. ` +
      (rent ? "Rent vs area median: the same as the median rent on new leases in the suburb over the past year (see Area rents; WA only for now) scores 50, a third below 100, a third above 0; cheaper can mean better value, or a smaller or older home (suburb medians mix all types of home). "
            : "Price vs area median: the same as the area's estimated median (see Area prices) scores 50, a third below 100, a third above 0; cheaper can mean better value, or a smaller or older home. Area 5-year growth: compared with the capital as a whole (homes outside it with the rest of the state). ") +
      `Sorted by overall score, homes over budget come last, with homes without a ${rent ? "rent" : "price"} just before them. The score only helps you rank your list: it can't see the home itself, its condition, the interior or the neighbours.`);
}

function addSuburb(text) {
  const t = String(text || "").trim();
  if (!t) return false;
  const m = t.match(/^(.*?)[\s,]*\(?(\d{4})?\)?$/);
  const name = m[1].trim().toUpperCase(), pc = m[2];
  const s = SUBURBS.find(x => x.n.toUpperCase() === name && (!pc || x.p === pc));
  if (!s) { $("suburbInput").setCustomValidity(T("没找到这个区域", "Couldn't find this suburb")); $("suburbInput").reportValidity(); return false; }
  $("suburbInput").setCustomValidity("");
  if (!state.criteria.suburbs.some(x => x.n === s.n && x.p === s.p)) state.criteria.suburbs.push({ n: s.n, p: s.p });
  $("suburbInput").value = "";
  return true;
}

function criteriaChanged(opts = {}) {
  saveState();
  renderCriteria();
  renderLinks();
  renderCandidates();
  drawCandidates();
  if (opts.suburbs) { drawSuburbs(true); renderCompare(); }
  renderBudget();   // 预算、房型、所选区域变了：「按预算找区」跟着变
  if (!state.loan.price || opts.suburbs) renderLoan();
  if (!state.rentCost.rent) renderRentCost();   // ④ 租房成本没填租金时用 ① 的最高租金
}

function wireCriteria() {
  buildPriceSelects();
  buildSelect($("minLand"), LAND_STEPS, v => v + " m²", T("不限", "Any"));
  buildSelect($("maxLand"), LAND_STEPS, v => v + " m²", T("不限", "Any"));
  buildSeg($("beds"), [[0, T("不限", "Any")], [1, "1+"], [2, "2+"], [3, "3+"], [4, "4+"], [5, "5+"]]);
  buildSeg($("baths"), [[0, T("不限", "Any")], [1, "1+"], [2, "2+"], [3, "3+"]]);
  buildSeg($("cars"), [[0, T("不限", "Any")], [1, "1+"], [2, "2+"], [3, "3+"]]);

  const k = () => state.criteria;
  $("suburbAdd").addEventListener("click", () => { if (addSuburb($("suburbInput").value)) criteriaChanged({ suburbs: true }); });
  $("suburbInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (addSuburb($("suburbInput").value)) criteriaChanged({ suburbs: true }); } });
  $("suburbInput").addEventListener("input", () => {   // 从下拉提示里点选后直接添加
    const v = $("suburbInput").value;
    if (SUBURBS.some(s => `${s.n} ${s.p}` === v) && addSuburb(v)) criteriaChanged({ suburbs: true });
  });
  $("suburbChips").addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (b) { k().suburbs.splice(+b.dataset.i, 1); criteriaChanged({ suburbs: true }); }
  });
  $("nearby").addEventListener("change", e => { k().nearby = e.target.checked; criteriaChanged(); });
  onSeg($("mode"), v => { k().mode = v; criteriaChanged(); });
  $("types").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const t = b.dataset.v, list = k().types;
    k().types = list.includes(t) ? list.filter(x => x !== t) : [...list, t];
    criteriaChanged();
  });
  for (const id of ["minPrice", "maxPrice", "minLand", "maxLand"])
    $(id).addEventListener("change", e => { k()[id] = Number(e.target.value); if (id === "maxPrice") resetBudgetShown(); criteriaChanged(); });
  onSeg($("beds"), v => { k().beds = +v; criteriaChanged(); });
  onSeg($("baths"), v => { k().baths = +v; criteriaChanged(); });
  onSeg($("cars"), v => { k().cars = +v; criteriaChanged(); });
  onSeg($("build"), v => { k().build = v; criteriaChanged(); });
  $("keywords").addEventListener("change", e => { k().keywords = e.target.value; criteriaChanged(); });
  $("excludeOffer").addEventListener("change", e => { k().excludeOffer = e.target.checked; criteriaChanged(); });
  $("pets").addEventListener("change", e => { k().pets = e.target.checked; criteriaChanged(); });
  $("furnished").addEventListener("change", e => { k().furnished = e.target.checked; criteriaChanged(); });
  onSeg($("strataRule"), v => { k().strata = v; criteriaChanged(); });
  onSeg($("floodRule"), v => { k().flood = v; criteriaChanged(); });
  onSeg($("fireRule"), v => { k().fire = v; criteriaChanged(); });
  onSeg($("crimeRule"), v => { k().crime = v; criteriaChanged(); });
  onSeg($("primaryKm"), v => { k().primaryKm = +v; criteriaChanged(); });
  onSeg($("secondaryKm"), v => { k().secondaryKm = +v; criteriaChanged(); });
  $("schoolAdd").addEventListener("click", () => { if (addTarget($("schoolInput").value)) criteriaChanged(); });
  $("schoolInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (addTarget($("schoolInput").value)) criteriaChanged(); } });
  $("schoolInput").addEventListener("input", () => {   // 从下拉提示里点选后直接添加
    const v = $("schoolInput").value;
    $("schoolInput").setCustomValidity("");
    if (SCHOOLS && SCHOOLS.schools.some(s => s.n === v && (isPubP(s) || isPubS(s))) && addTarget(v)) criteriaChanged();
  });
  $("schoolChips").addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (b) { k().targets.splice(+b.dataset.i, 1); criteriaChanged(); }
  });
}

// ============================================================
//  ② 地图
// ============================================================
let map, baseLayers = {}, overlayLayers = {}, suburbLayer, candLayer, lotLayer;
// 把政府地图服务的图片切成地图瓦片（每块按它的经纬度范围向服务器要一张图）
const ArcExport = window.L ? L.TileLayer.extend({
  getTileUrl(c) {
    const ts = this.getTileSize(), crs = this._map.options.crs;
    const nw = crs.project(this._map.unproject(c.scaleBy(ts), c.z));
    const se = crs.project(this._map.unproject(c.add([1, 1]).scaleBy(ts), c.z));
    return this._url + "&bbox=" + [nw.x, se.y, se.x, nw.y].map(v => v.toFixed(2)).join(",");
  }
}) : null;
// base：地图服务网址（…/MapServer）
const exportUrl = (base, extra) => `${base}/export?f=image&bboxSR=3857&imageSR=3857&size=256,256&dpi=96&${extra}`;
const overlayBase = o => o.url || `${SLIP}/${o.service}/MapServer`;

function initMap() {
  if (!window.L) {
    const el = $("map");
    if (el) el.innerHTML = `<div class="empty" style="padding:36px 16px">${esc(T("地图库暂时无法加载（网络或 CDN 波动），下方的筛选、候选清单和贷款计算仍可正常使用。", "Map library could not load right now — search, shortlist and loan calculator below still work."))}</div>`;
    return;
  }
  map = L.map("map", { scrollWheelZoom: false, zoomSnap: 0.5 }).setView(R().center, 11);
  baseLayers.street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  // 航拍图：每个州用自己政府的（西澳 Landgate，新州 Spatial Services）
  baseLayers.aerialWA = new ArcExport(exportUrl(`${SLIP}/Locate/MapServer`, "format=jpg"), { maxZoom: 20, attribution: T("航拍图", "Aerial") + " &copy; Landgate / SLIP" });
  baseLayers.aerialNSW = L.tileLayer("https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, maxNativeZoom: 19, attribution: T("航拍图", "Aerial") + " &copy; Spatial Services NSW" });
  baseLayers.aerialQLD = L.tileLayer("https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, attribution: T("航拍图", "Aerial") + " &copy; State of Queensland" });
  // 南澳没有公开的航拍图：第二个底图用南澳政府的街道图（有地块边界和门牌号）
  baseLayers.aerialSA = L.tileLayer(LYS.street, { maxZoom: 20, attribution: T("地块图", "Lot map") + " &copy; Location SA" });
  baseLayers.aerialVIC = L.tileLayer("https://base.maps.vic.gov.au/wmts/AERIAL_WM_256/EPSG:3857:256/{z}/{x}/{y}.png",
    { maxZoom: 20, maxNativeZoom: 19, attribution: T("航拍图 &copy; Vicmap（维州政府）", "Aerial &copy; Vicmap (Victorian Government)") });
  baseLayers.aerialTAS = L.tileLayer(LYT.ortho, { maxZoom: 20, maxNativeZoom: 19,
    attribution: T("航拍图 &copy; State of Tasmania（theLIST，CC BY-NC-ND 3.0 AU）", "Aerial &copy; State of Tasmania (theLIST, CC BY-NC-ND 3.0 AU)") });
  setSeg($("basemap"), state.ui.basemap);
  onSeg($("basemap"), v => { state.ui.basemap = v; saveState(); showBasemap(); });
  $("layerToggles").addEventListener("change", e => {
    const id = e.target.dataset.o; if (!id) return;
    state.ui.overlays[id] = e.target.checked; saveState();
    syncOverlays();
  });
  map.on("zoomend", syncOverlays);

  suburbLayer = L.layerGroup().addTo(map);
  lotLayer = L.layerGroup().addTo(map);
  candLayer = L.layerGroup().addTo(map);
  map.on("click", onMapClick);
  map.on("popupclose", () => { popupCandId = null; });
  map.on("focus", () => map.scrollWheelZoom.enable());
  map.on("blur", () => map.scrollWheelZoom.disable());
}
function showBasemap() {
  if (!map) return;
  const want = state.ui.basemap === "aerial" ? "aerial" + state.region : "street";
  for (const [key, layer] of Object.entries(baseLayers)) { if (key === want) layer.addTo(map); else if (map.hasLayer(layer)) map.removeLayer(layer); }
}
// 换州时重新建地图图层（各州的政府图层不一样）
function setupOverlays() {
  if (!map) return;
  for (const layer of Object.values(overlayLayers)) if (map.hasLayer(layer)) map.removeLayer(layer);
  overlayLayers = {};
  const list = overlaysFor(state.region);
  $("layerToggles").innerHTML = list.map(o => o.later
    ? `<span class="check later">${o.name} <span class="later-tag">${T("以后添加", "coming later")}</span></span>`
    : `<label class="check"><input type="checkbox" data-o="${o.id}"${state.ui.overlays[o.id] ? " checked" : ""}>` +
      `${o.color ? `<i style="background:${o.color}; opacity:.55; border:1px solid ${o.color}"></i>` : ""}${o.name}</label>`).join("");
  for (const o of list.filter(x => !x.later)) {
    overlayLayers[o.id] = o.custom === "crime" ? buildCrimeLayer() : o.custom === "schools" ? buildSchoolLayer()
      : o.custom === "fengshui" ? (FS.mapLayer({ map, state, L }) || L.layerGroup())
      : o.parts ? buildParts(o)
      : o.wms ? L.tileLayer.wms(`${VIC_GEO}/wms`, { layers: o.wms.layers, styles: "", format: "image/png", transparent: true,
          ...(o.wms.cql ? { CQL_FILTER: o.wms.cql } : {}), ...(o.wms.sld ? { SLD_BODY: o.wms.sld } : {}),
          opacity: o.wms.sld ? 1 : 0.7, maxZoom: 20, minZoom: o.minZoom || 0, zIndex: 5 })
      : new ArcExport(exportUrl(overlayBase(o), overlayParams(o)), { opacity: o.style ? 1 : 0.7, maxZoom: 20, minZoom: o.minZoom || 0, zIndex: 5 });
  }
  showBasemap();
  syncOverlays();
}
// 几种图层叠成一个（昆州）：tiles = 现成的瓦片；feature = 按地图范围下载要素来画；其他 = 政府地图服务的图片
function buildParts(o) {
  const g = L.layerGroup();
  for (const p of o.parts) {
    g.addLayer(p.tiles ? L.tileLayer(p.tiles, { opacity: p.opacity || 0.6, maxZoom: 20, maxNativeZoom: 19, zIndex: 5 })
      : p.feature ? new FeatureLite(p)
      : p.local ? new LocalTiles(p)
      : new ArcExport(exportUrl(p.url, overlayParams(p)), { opacity: p.opacity || (p.style ? 1 : 0.7), maxZoom: 20, minZoom: p.minZoom || 0, zIndex: 5 }));
  }
  return g;
}
// 放大到 minZoom 以后，每次移动地图就按当前范围下载要素（GeoJSON）来画；缩小时清空
const FeatureLite = window.L ? L.LayerGroup.extend({
  initialize(p) { L.LayerGroup.prototype.initialize.call(this); this.p = p; this.seq = 0; },
  onAdd(m) { L.LayerGroup.prototype.onAdd.call(this, m); this.h = () => this.refresh(); m.on("moveend", this.h); this.refresh(); },
  onRemove(m) { m.off("moveend", this.h); this.seq++; this.clearLayers(); L.LayerGroup.prototype.onRemove.call(this, m); },
  async refresh() {
    const m = this._map; if (!m) return;
    const seq = ++this.seq;
    if (m.getZoom() < (this.p.minZoom || 0)) { this.clearLayers(); return; }
    const b = m.getBounds(), px = (b.getEast() - b.getWest()) / m.getSize().x;
    const u = new URL(this.p.feature + "/query");
    const q = { where: "1=1", geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(5)).join(","),
      geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects", outFields: "OBJECTID", returnGeometry: true,
      outSR: 4326, maxAllowableOffset: px, geometryPrecision: 6, resultRecordCount: 2000, f: "geojson" };
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    try {
      const j = await fetch(u).then(r => r.json());
      if (seq !== this.seq || !this._map) return;
      this.clearLayers();
      this.addLayer(L.geoJSON(j, { interactive: false, style: { color: this.p.color, weight: 1, opacity: 0.8, fillColor: this.p.color, fillOpacity: this.p.fill ?? 0.25 } }));
    } catch (e) {}
  }
}) : null;
// 南澳覆盖区：按地图范围读 data/househunt/sa/overlays/ 里的切块来画（local = 覆盖区简写 → 颜色）
const ovlCanvas = window.L ? L.canvas({ padding: 0.3 }) : null;
const LocalTiles = window.L ? L.LayerGroup.extend({
  initialize(p) { L.LayerGroup.prototype.initialize.call(this); this.p = p; this.seq = 0; },
  onAdd(m) { L.LayerGroup.prototype.onAdd.call(this, m); this.h = () => this.refresh(); m.on("moveend", this.h); this.refresh(); },
  onRemove(m) { m.off("moveend", this.h); this.seq++; this.clearLayers(); L.LayerGroup.prototype.onRemove.call(this, m); },
  async refresh() {
    const m = this._map; if (!m) return;
    const seq = ++this.seq;
    if (!OVL_INDEX || m.getZoom() < (this.p.minZoom || 0)) { this.clearLayers(); return; }
    const b = m.getBounds();
    const tiles = OVL_INDEX.tiles.filter(t => t[2] > b.getWest() && t[0] < b.getEast() && t[3] > b.getSouth() && t[1] < b.getNorth()).slice(0, 16);
    const loaded = await Promise.all(tiles.map(ovlTile));
    if (seq !== this.seq || !this._map) return;
    this.clearLayers();
    for (const tile of loaded) for (const [code, , , rings] of tile.f) {
      const color = this.p.local[code]; if (!color) continue;
      this.addLayer(L.polygon(rings.map(r => r.map(([x, y]) => [y, x])),
        { renderer: ovlCanvas, interactive: false, stroke: false, fillColor: color, fillOpacity: this.p.fill || 0.3, fillRule: "evenodd" }));
    }
  }
}) : null;
// 打开 / 关闭图层；自己画的图层（学校）缩得太小时先不显示
function syncOverlays() {
  if (!map) return;
  for (const o of overlaysFor(state.region).filter(x => !x.later)) {
    const layer = overlayLayers[o.id]; if (!layer) continue;
    const on = !!state.ui.overlays[o.id] && (!o.custom || map.getZoom() >= (o.minZoom || 0));
    if (on && !map.hasLayer(layer)) layer.addTo(map);
    if (!on && map.hasLayer(layer)) map.removeLayer(layer);
  }
  renderLegend();
}

// 犯罪率图层：8 个警区按「跟珀斯平均比」上色，中间写警区名字（不挡地图点击）
function buildCrimeLayer() {
  const g = L.layerGroup();
  if (!POLICE_GEO || !CRIME) return g;
  const cls = f => { const d = CRIME.districts[f.properties.district]; return d && d.rate ? crimeClass(crimeIndex(d)) : null; };
  L.geoJSON(POLICE_GEO, { interactive: false, style: f => {
    const c = cls(f);
    return { color: c ? c.color : "#898781", weight: 2, opacity: 0.9, fillColor: c ? c.color : "#898781", fillOpacity: 0.2 };
  } }).addTo(g);
  for (const f of POLICE_GEO.features) {
    const c = cls(f), [x, y] = f.properties.lp;
    L.marker([y, x], { interactive: false, keyboard: false, icon: L.divIcon({ className: "dlabel", iconSize: [130, 34], iconAnchor: [65, 17],
      html: `<span>${esc(f.properties.label)}${T(" 警区", " district")}${c ? `<br><small>${c.short}</small>` : ""}</span>` }) }).addTo(g);
  }
  return g;
}
// 学校图层：每所学校一个圆点，点开看名字、年级、人数
function buildSchoolLayer() {
  const g = L.layerGroup();
  if (!SCHOOLS) return g;
  for (const s of SCHOOLS.schools) {
    if (s.k === "X") continue;
    const color = s.g !== 1 ? SCHOOL_COLORS.private : s.k === "P" ? SCHOOL_COLORS.P : SCHOOL_COLORS.S;
    L.circleMarker([s.lat, s.lon], { radius: 6, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1, bubblingMouseEvents: false })
      .bindPopup(() => `<div class="pop-addr">${esc(s.n)}</div><div>${[schoolKind(s), yearsText(s), s.e ? s.e.toLocaleString() + T(" 名学生", " students") : ""].filter(Boolean).join(" · ")}</div>` +
        `<a href="${esc(schoolUrl(s))}" target="_blank" rel="noopener">${s.g !== 1 ? T("搜索这所学校", "Search for this school") : (GEP.en ? { NSW: "School website", VIC: "Check zones on Find my School", QLD: "Check catchments on EdMap" } : { NSW: "学校网站", VIC: "Find my School 查学区", QLD: "EdMap 查学区" })[state.region] || T("学校资料和学区", "School profile and intake area")} ↗</a>`, { maxWidth: 280 })
      .addTo(g);
  }
  return g;
}
function renderLegend() {
  const on = id => state.ui.overlays[id], parts = [];
  if (on("crime") && CRIME && state.region === "WA") parts.push(`<span><b>${T("犯罪率（警区）", "Crime (police districts)")}</b></span>` + CRIME_CLASSES.map(c => `<span><i style="background:${c.color}"></i>${c.short}</span>`).join(""));
  if (on("schools") && SCHOOLS) parts.push(`<span><b>${T("学校", "Schools")}</b></span><span><i class="dot" style="background:${SCHOOL_COLORS.P}"></i>${T("公立小学", "Government primary")}</span>` +
    `<span><i class="dot" style="background:${SCHOOL_COLORS.S}"></i>${T("公立中学（含小学到中学）", "Government secondary (incl. K–12)")}</span><span><i class="dot" style="background:${SCHOOL_COLORS.private}"></i>${T("私立学校", "Non-government")}</span>` +
    (map.getZoom() < 12 ? `<span>${T("（再放大一点才显示）", "(zoom in a little to see them)")}</span>` : ""));
  if (on("fengshui") && FS_READY) parts.push(`<span><b>${T("风水", "Feng shui")}</b></span><span><i style="background:${FS.LUO_COLOR}"></i>${T("红箭头 = 房子朝向（向），虚线 = 罗盘八方分界", "red arrow = facing, dashed lines = the eight compass sectors")}</span>` +
    `<span><i class="dot" style="background:#c9302c"></i>${T("要注意（路冲、反弓、医院、墓地等）", "watch (roads pointing at it, reverse bows, hospitals, cemeteries…)")}</span><span><i class="dot" style="background:#1a7f37"></i>${T("好的（前方有水、靠山等）", "good (water in front, backing hills…)")}</span>` +
    (map.getZoom() < 15 ? `<span>${T("（放大到街道才显示）", "(zoom in to street level to see it)")}</span>` : ""));
  $("mapLegend").innerHTML = parts.join("");
}

const boundaryCache = {};
let suburbDrawSeq = 0;
async function drawSuburbs(fit) {
  if (!map || !suburbLayer) return;
  const seq = ++suburbDrawSeq, reg = state.region, subs = state.criteria.suburbs.slice();
  suburbLayer.clearLayers();
  const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#333";
  for (const s of subs) {
    if (seq !== suburbDrawSeq || state.region !== reg) return;
    const key = reg + s.n + s.p;
    try {
      if (!boundaryCache[key]) {
        const info = SUBURBS.find(x => x.n === s.n && x.p === s.p);
        const rows = reg === "SA"
          ? await arcQuery(`${LYS.base}/1`, { where: `UPPER(suburb)='${sq(s.n.toUpperCase())}'`, outFields: "suburb,postcode", returnGeometry: true, outSR: 4326 })
              .then(rs => rs.filter(r => !r.postcode || String(r.postcode) === String(s.p)))
          : reg === "TAS"
          ? await arcQuery(LYT.locality, { where: `UPPER(NAME)='${sq(s.n.toUpperCase())}'`, outFields: "NAME", returnGeometry: true, outSR: 4326 })
          : reg === "QLD"
          ? (await arcQuery(LYQ.locality, { where: `UPPER(locality)='${sq(s.n.toUpperCase())}'`, outFields: "locality", returnGeometry: true, outSR: 4326 }))
              .filter(r => !info || r._geom.rings.some(ring => ring.some(([x, y]) => x >= info.bbox[0] - 0.01 && x <= info.bbox[2] + 0.01 && y >= info.bbox[1] - 0.01 && y <= info.bbox[3] + 0.01)))
          : reg === "VIC"
          ? await arcQuery(LYV.locality, { where: `locality_name='${sq((info && info.q) || s.n.toUpperCase())}'`, outFields: "locality_name", returnGeometry: true, outSR: 4326 })
          : reg === "NSW"
          ? await arcQuery(LYN.suburb, { where: `suburbname='${sq(s.n.toUpperCase())}' AND postcode=${parseInt(s.p, 10) || 0}`, outFields: "suburbname", returnGeometry: true, outSR: 4326 })
          : await slip(LY.locality, { where: `name='${sq(s.n.toUpperCase())}' AND postcode='${sq(s.p)}'`, outFields: "name", returnGeometry: true, outSR: 4326 });
        boundaryCache[key] = rows.flatMap(r => r._geom.rings.map(ring => ring.map(([x, y]) => [y, x])));
      }
      if (seq !== suburbDrawSeq || state.region !== reg) return;
      L.polygon(boundaryCache[key], { color: ink, weight: 2, dashArray: "6 5", fill: false, interactive: false }).addTo(suburbLayer);
    } catch (e) {}
  }
  if (seq !== suburbDrawSeq || state.region !== reg) return;
  if (fit) fitMap();
}
function fitMap() {
  if (!map || !window.L) return;
  const b = L.latLngBounds([]);
  for (const s of state.criteria.suburbs) {
    const info = SUBURBS.find(x => x.n === s.n && x.p === s.p);
    if (info) b.extend([[info.bbox[1], info.bbox[0]], [info.bbox[3], info.bbox[2]]]);
  }
  for (const c of state.candidates) b.extend([c.pt[1], c.pt[0]]);
  if (b.isValid()) map.fitBounds(b, { padding: [20, 20], maxZoom: 16 });
  else map.setView(R().center, 11);
}
function drawCandidates() {
  if (!map || !candLayer) return;
  candLayer.clearLayers();
  for (const c of state.candidates) {
    const ev = evaluate(c);
    const cls = !c.checks ? "" : ev.ok ? "pass" : "fail";
    L.marker([c.pt[1], c.pt[0]], {
      icon: L.divIcon({ className: "pin " + cls, html: `<span>${c.no}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
      title: c.address, keyboard: true
    }).on("click", () => showCandidateOnMap(c.id, false)).addTo(candLayer);
  }
  refreshFsLayer();
}
let popupCandId = null, candPopup = null;   // 地图上正在显示哪个候选房源的弹出框（查询完成后要刷新）
function showCandidateOnMap(id, pan) {
  if (!map || !lotLayer) return;
  const c = state.candidates.find(x => x.id === id); if (!c) return;
  lotLayer.clearLayers();
  if (c.ring) L.polygon(c.ring.map(([x, y]) => [y, x]), { color: "#e8590c", weight: 3, fillOpacity: 0.12, interactive: false }).addTo(lotLayer);
  if (pan) map.setView([c.pt[1], c.pt[0]], Math.max(map.getZoom(), 17));
  const ev = evaluate(c);
  candPopup = L.popup({ maxWidth: 300 }).setLatLng([c.pt[1], c.pt[0]]).setContent(
    `<div class="pop-addr">#${c.no} ${esc(c.address)}</div>` +
    `<div>${esc(factsLine(c))}</div>` +
    `<div class="pop-checks">${["strata", "area", "flood", "fire", "price", "crime", "school", "fengshui"].filter(id => checkDef(id)).map(id => miniCheck(id, resultOf(checkDef(id), c))).join("")}</div>` +
    `<div>${c.checks ? (ev.ok ? "✓ " + (c.price == null ? (isRent() ? T("符合已知条件（租金还没填）", "Matches what we know (no rent yet)") : T("符合已知条件（价格还没填）", "Matches what we know (no price yet)")) : T("符合条件", "Matches")) : T("✗ 不符合：", "✗ Doesn't match: ") + esc(ev.why.join(T("、", ", ")))) : T("查询中…", "Checking…")}</div>` +
    `<a href="#cand-${c.id}" data-jump="${c.id}">${T("看详细 ↓", "Details ↓")}</a>`).openOn(map);
  popupCandId = id;   // 要在 openOn 之后设：打开新弹出框时会先关掉旧的（关掉时会清空这个记录）
}
function miniCheck(id, r) {
  const def = checkDef(id);
  r = r || { level: "pending", text: T("查询中…", "Checking…") };
  return `<div class="chk mini ${r.level}"><span class="ic">${LEVEL[r.level][0]}</span><div><b>${def.name}</b><span class="txt">${esc(r.text)}</span></div></div>`;
}

async function onMapClick(e) {
  const pt = [e.latlng.lng, e.latlng.lat];
  const pop = L.popup({ maxWidth: 300 }).setLatLng(e.latlng).setContent(T("正在查询这个位置…", "Checking this spot…")).openOn(map);
  try {
    const row = await addressAt(pt);
    const site = row ? siteFromRow(row) : { pt, ring: null, area: null };
    lotLayer.clearLayers();
    if (site.ring) L.polygon(site.ring.map(([x, y]) => [y, x]), { color: "#e8590c", weight: 2, fillOpacity: 0.1, interactive: false }).addTo(lotLayer);
    // 地块面积看下面的「面积」一项（有官方登记面积时用它，和按边界算的可能差几个百分点，所以这里不再写）
    const head = row ? `<div class="pop-addr">${esc(formatAddress(row))}</div>${site.ring ? "" : `<div>${T("（南澳没有公开的地块边界）", "(SA has no public lot boundaries)")}</div>`}`
                     : `<div class="pop-addr">${T("这里没有门牌地址", "No street address here")}</div><div>${T("可能是道路、公园或河流", "Possibly a road, park or river")}</div>`;
    // 犯罪率和学校是现算的，马上就有；strata、洪水、山火要去政府服务器查
    await ensureCatchments(site.pt);
    const here = { pt: site.pt, suburb: row && row.locality, region: state.region, postcode: row && (row.postcode || postcodeFor(row.locality, site.pt)) };
    const live = ["price", "crime", "school"].map(id => miniCheck(id, checkDef(id).live(here))).join("");
    // 「面积」：有地块才查（官方登记面积、昆州 / 塔州的房屋占地）
    const ids = row ? (site.ring ? ["strata", "area", "flood", "fire"] : ["strata", "flood", "fire"]) : ["flood", "fire"];
    pop.setContent(head + `<div class="pop-checks">${ids.map(id => miniCheck(id)).join("")}${live}</div>`);
    const res = await runChecks(site, ids);
    const box = document.createElement("div");
    box.innerHTML = head + `<div class="pop-checks">${ids.map(id => miniCheck(id, res[id])).join("")}${live}</div>`;
    if (row) {
      const btn = document.createElement("button");
      btn.className = "btn small primary"; btn.type = "button"; btn.textContent = T("加入候选清单", "Add to shortlist");
      btn.addEventListener("click", () => { map.closePopup(); addCandidate(row, null); });
      box.appendChild(btn);
    }
    pop.setContent(box);
  } catch (err) {
    pop.setContent(`<span class="error">${T("查询失败：", "Check failed: ")}${esc(err.message)}</span>`);
  }
}

// ============================================================
//  ③ 候选房源
// ============================================================
// 这个区名（大写）在当前州的哪个邮编：同名的区按范围判断
function postcodeFor(locality, pt) {
  const list = SUBURBS.filter(s => s.n.toUpperCase() === String(locality || "").toUpperCase());
  if (list.length <= 1) return list[0] ? list[0].p : null;
  const hit = list.find(s => pt[0] >= s.bbox[0] && pt[0] <= s.bbox[2] && pt[1] >= s.bbox[1] && pt[1] <= s.bbox[3]);
  return (hit || list[0]).p;
}
// 地图上点的位置：门牌地址和地块
async function addressAt(pt) {
  if (state.region === "TAS") {
    // 塔州：这个位置的地块；strata 用整个 strata 的土地。再找土地上的门牌（有整栋楼 / 整块地的门牌就用它）
    const here = (await arcQuery(LYT.parcel, atPoint(pt, { outFields: "PID,TENURE_TY" }))).filter(r => r.TENURE_TY);
    if (!here.length) return null;
    const sp = here.find(r => TAS_STRATA.test(r.TENURE_TY));
    const land = await tasLand(sp ? null : here[0].PID, pt);
    if (!land) return null;
    const addrs = (await arcQuery(LYT.address, { ...onArea(simplifyRing(mainRing(land.geom))), outFields: TAS_ADDR_FIELDS, returnGeometry: true, outSR: 4326 }))
      .filter(a => a.ST_NO_FROM);
    if (!addrs.length) return null;
    const a = addrs.find(x => !x.UNIT_NUMB && !/Parent/i.test(x.GEO_TYPE || "")) || addrs.find(x => !x.UNIT_NUMB) || addrs[0];
    const row = tasRow(a, land.geom);
    row.land_id = "tas:" + land.key; row.unit = null;   // 多单位的楼：用整栋楼
    if (land.lots > 1) row.strataLots = land.lots;
    return row;
  }
  if (state.region === "SA") {
    // 附近没有门牌地址时地址库会报错，当作"这里没有地址"
    const j = await saGeocode("reverseGeocode", { location: `${pt[0]},${pt[1]}`, distance: 40 }).catch(() => ({}));
    const a = j.address; if (!a || !a.Street || !/^\d/.test(a.Street)) return null;
    const p = parseAddress(`${a.Street} ${a.Suburb || a.Locality || ""}`);
    if (!p.suburb || !p.street) return null;
    const rows = await findAddressSA({ ...p, unit: null });
    return rows.find(r => String(r.road_number_1) === p.num) || rows[0] || null;
  }
  if (state.region === "QLD") {
    const base = (await arcQuery(LYQ.base, atPoint(pt, { outFields: "lot,plan,lotplan", returnGeometry: true, outSR: 4326 }))).filter(r => r._geom && r._geom.rings);
    if (!base.length) return null;
    const b = base[0], land = await qldLand(b, base), geom = land.geom;
    const scheme = /^0+$/.test(b.lot || "");
    const addrs = await arcQuery(LYQ.address, { where: scheme ? `plan='${sq(b.plan)}'` : `lotplan='${sq(b.lotplan)}'`, outFields: QLD_ADDR_FIELDS, resultRecordCount: 2000 });
    if (!addrs.length) return null;
    const units = addrs.filter(a => a.unit_number);
    const row = qldRow(addrs.find(a => !a.unit_number) || addrs[0], geom, land.key);
    row.unit = null;   // 多单位的楼：用整栋楼
    if (units.length > 1) row.strataLots = units.length;
    return row;
  }
  if (state.region === "VIC") {
    const rows = await arcQuery(LYV.propAddr, atPoint(pt, { outFields: VIC_ADDR_FIELDS.replace(/(^|,)/g, "$1add_").replace("add_property_pfi", "prop_pfi"),
      returnGeometry: true, outSR: 4326 }));
    const list = rows.filter(r => r._geom && r._geom.rings && r.add_house_number_1 != null)
      .map(r => vicRow({ ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/^add_/, ""), v])), property_pfi: r.prop_pfi }, r._geom));
    if (!list.length) return null;
    const units = list.filter(r => r.unit);
    const row = list.find(r => !r.unit) || { ...units[0], unit: null };   // 多单位的楼：用整栋楼
    if (units.length > 1) row.strataLots = units.length;
    return row;
  }
  if (state.region === "NSW") {
    const rows = await arcQuery(LYN.property, atPoint(pt, { outFields: "address,propid,valnetlotcount", returnGeometry: true, outSR: 4326 }));
    const list = rows.filter(r => r._geom && r._geom.rings && r.address).map(nswRow);
    return list.find(r => !r.unit) || list[0] || null;   // strata 楼：用整栋楼那一条
  }
  const rows = await slip(LY.address, atPoint(pt, { outFields: ADDR_FIELDS, returnGeometry: true, outSR: 4326 }));
  return rows.find(r => r._geom && r._geom.rings) || null;
}
// 新州地址库的一条（例如 "34/8 ESSEX STREET EPPING"）→ 换成跟西澳一样的字段，后面的代码可以共用
function nswRow(r) {
  let a = String(r.address || "").toUpperCase().trim(), unit = null;
  const um = a.match(/^(\d+[A-Z]?)\/(.+)$/);
  if (um) { unit = um[1]; a = um[2]; }
  const toks = a.split(" ");
  let locality = "";
  for (let n = Math.min(4, toks.length - 1); n >= 1; n--) {
    const cand = toks.slice(-n).join(" ");
    if (SUBURB_NAMES.has(cand)) { locality = cand; toks.splice(-n); break; }
  }
  let num1 = null, num2 = null, lot = null;
  if (toks[0] === "LOT" && toks[1]) { lot = toks[1]; toks.splice(0, 2); }
  else if (/^\d/.test(toks[0] || "")) {
    const m = toks[0].match(/^(\d+[A-Z]?)(?:-(\d+[A-Z]?))?$/);
    if (m) { num1 = m[1]; num2 = m[2] || null; toks.shift(); }
  }
  let type = null;
  if (toks.length > 1 && STREET_TYPES[toks[toks.length - 1]]) type = STREET_TYPES[toks.pop()];
  return { land_id: "nsw:" + r.propid, road_number_1: num1, road_number_2: num2, lot_number: lot, road_name: toks.join(" "), road_type: type,
           road_suffix: null, locality, unit, strataLots: r.valnetlotcount, _geom: r._geom };
}
// 昆州地址库的一条 → 换成跟西澳一样的字段（昆州地址库没有邮编，邮编按区名查）
function qldRow(a, geom, landKey) {
  const part = (n, x) => n == null || n === "" ? null : `${n}${x || ""}`;
  const type = String(a.street_type || "").toUpperCase();
  return { land_id: "qld:" + (landKey || a.lotplan), road_number_1: part(a.street_no_1, a.street_no_1_suffix), road_number_2: part(a.street_no_2, a.street_no_2_suffix),
           lot_number: null, road_name: String(a.street_name || "").toUpperCase(), road_type: STREET_TYPES[type] || type || null,
           road_suffix: a.street_suffix || null, locality: String(a.locality || "").toUpperCase(), postcode: null,
           unit: part(a.unit_number, a.unit_suffix), _geom: geom };
}
// community titles scheme 的整块地在地籍图上常常分成几块，lot 写法也不一样（"0"、"00000"），都算同一块
const qldKey = r => /^0+$/.test(r.lot || "") ? "0" + r.plan : r.lotplan;
async function qldLand(hit, rows) {
  if (/^0+$/.test(hit.lot || "")) {
    const all = (await arcQuery(LYQ.base, { where: `plan='${sq(hit.plan)}'`, outFields: "lot,plan,lotplan", returnGeometry: true, outSR: 4326 })).filter(r => r._geom && r._geom.rings);
    if (all.length) rows = all;
  }
  const key = qldKey(hit);
  return { key, geom: { rings: rows.filter(r => r._geom && qldKey(r) === key).flatMap(r => r._geom.rings) } };
}
// 昆州找地址：先在地址库里按街道查（快），挑出最接近的几个，再按地址点查它们的地块
async function findAddressQLD(p) {
  const q = where => arcQuery(LYQ.address, { where, outFields: QLD_ADDR_FIELDS, resultRecordCount: 2000 });
  const base = `UPPER(locality)='${sq(p.suburb)}'`;
  let addrs = await q(`${base} AND UPPER(street_name)='${sq(p.street)}'`);
  if (!addrs.length) addrs = await q(`${base} AND UPPER(street_name) LIKE '${sq(p.street.slice(0, Math.max(3, p.street.length - 2)))}%'`);
  const n = p.num ? parseInt(p.num, 10) : null;
  const groups = new Map();
  for (const a of addrs) {
    if (!a.street_no_1 || !a.longitude) continue;
    const r = qldRow(a, null, null);
    if (p.unit && r.unit && r.unit !== p.unit) continue;
    const key = [r.road_number_1, r.road_number_2, r.road_name, r.road_type, p.unit ? r.unit : ""].join("|");
    const g = groups.get(key);
    if (!g) groups.set(key, { row: p.unit ? r : { ...r, unit: null }, pt: [a.longitude, a.latitude], units: r.unit ? 1 : 0, lotplan: a.lotplan, plan: a.plan });
    else if (r.unit) g.units++;
  }
  const score = g => (p.num && String(g.row.road_number_1) === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.row.road_number_1, 10) || 9999) - n));
  const top = [...groups.values()].sort((a, b) => score(a) - score(b)).slice(0, 8);
  const out = await Promise.all(top.map(async g => {
    const rows = (await arcQuery(LYQ.base, atPoint(g.pt, { outFields: "lot,plan,lotplan", returnGeometry: true, outSR: 4326 }))).filter(r => r._geom && r._geom.rings);
    const hit = rows.find(r => r.lotplan === g.lotplan) || rows.find(r => r.plan === g.plan) || rows[0];
    if (!hit) return null;
    const land = await qldLand(hit, rows);
    return { ...g.row, land_id: "qld:" + land.key, _geom: land.geom, strataLots: g.units > 1 ? g.units : null };
  }));
  // 同一个门牌在地址库里偶尔有两条（例如整栋楼一条、单位一条），同一块地、显示出来一样的只留一条
  const shown = r => r.land_id + "|" + formatAddress(r, p.unit);
  return out.filter((r, i, a) => r && a.findIndex(x => x && shown(x) === shown(r)) === i);
}
// 维州地址库的一条 → 换成跟西澳一样的字段。locality 去掉括号（"ASCOT (BALLARAT)" → "ASCOT"），邮编直接用地址库的
function vicRow(a, geom) {
  const part = (p, n, x) => n == null || n === "" ? null : `${p || ""}${n}${x || ""}`;
  return { land_id: "vic:" + a.property_pfi, road_number_1: part(a.house_prefix_1, a.house_number_1, a.house_suffix_1),
           road_number_2: part("", a.house_number_2, a.house_suffix_2), lot_number: null, road_name: a.road_name,
           road_type: STREET_TYPES[a.road_type] || a.road_type, road_suffix: a.road_suffix || null,
           locality: String(a.locality_name || "").replace(/\s*\(.*\)$/, ""), postcode: a.postcode || null,
           unit: part(a.blg_unit_prefix_1, a.blg_unit_id_1, a.blg_unit_suffix_1), _geom: geom };
}
// 维州找地址：先在地址库里按街道查（快），挑出最接近的几个，再按地址点查它们的地块范围
async function findAddressVIC(p) {
  const locs = [...new Set(SUBURBS.filter(s => s.n.toUpperCase() === p.suburb).map(s => s.q || s.n.toUpperCase()))];
  const inLoc = `locality_name IN (${locs.map(x => `'${sq(x)}'`).join(",")})`;
  const q = where => arcQuery(LYV.address, { where, outFields: VIC_ADDR_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 2000 });
  let addrs = await q(`${inLoc} AND road_name='${sq(p.street)}'`);
  if (!addrs.length) addrs = await q(`${inLoc} AND road_name LIKE '${sq(p.street.slice(0, Math.max(3, p.street.length - 2)))}%'`);
  const n = p.num ? parseInt(p.num, 10) : null;
  // 同一个门牌的单位合成一条（除非指定了单位号）
  const groups = new Map();
  for (const a of addrs) {
    if (!a._geom || a.house_number_1 == null) continue;
    const r = vicRow(a, null);
    if (p.unit && r.unit && r.unit !== p.unit) continue;
    const key = [r.road_number_1, r.road_number_2, r.road_name, r.road_type, r.locality, p.unit ? r.unit : ""].join("|");
    const g = groups.get(key);
    if (!g) groups.set(key, { row: p.unit ? r : { ...r, unit: null }, pt: [a._geom.x, a._geom.y], units: r.unit ? 1 : 0, pfi: a.property_pfi });
    else if (r.unit) g.units++;
  }
  const score = g => (p.num && String(g.row.road_number_1) === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.row.road_number_1, 10) || 9999) - n));
  const top = [...groups.values()].sort((a, b) => score(a) - score(b)).slice(0, 8);
  const out = await Promise.all(top.map(async g => {
    const props = await arcQuery(LYV.property, atPoint(g.pt, { outFields: "prop_pfi", returnGeometry: true, outSR: 4326 }));
    const hit = props.find(x => x.prop_pfi === g.pfi) || props[0];
    if (!hit || !hit._geom) return null;
    return { ...g.row, _geom: hit._geom, strataLots: g.units > 1 ? g.units : null };
  }));
  return out.filter(Boolean);
}
// 新州找地址：先按完整地址查（很快），再按门牌开头查，最后按街道查（慢，十几秒）
async function findAddressNSW(p) {
  const q = (where, n = 50) => arcQuery(LYN.property, { where, outFields: "address,propid,valnetlotcount", returnGeometry: true, outSR: 4326, resultRecordCount: n });
  let rows = [];
  if (p.num) {
    const base = `${p.num} ${p.street}`;
    if (p.type) rows = await q(`address='${sq(`${base} ${STREET_FULL[p.type] || p.type} ${p.suburb}`)}'`);
    if (!rows.length) rows = (await q(`address LIKE '${sq(base)} %'`, 2000)).filter(r => String(r.address).endsWith(" " + p.suburb));
  }
  if (!rows.length) {
    $("addrResults").innerHTML = T(`<p class="hint">没有找到完全一样的门牌号，正在按街道查找（可能要十几秒）…</p>`, `<p class="hint">No exact street number found; searching the whole street (may take 10–20 seconds)…</p>`);
    const n = p.num ? parseInt(p.num, 10) : 0;
    const addrs = await arcQuery(LYN.addressStr, { where: `suburbname='${sq(p.suburb)}' AND roadname='${sq(p.street)}'`, outFields: "propid,housenumberfirst", resultRecordCount: 2000 });
    addrs.sort((a, b) => Math.abs((a.housenumberfirst || 0) - n) - Math.abs((b.housenumberfirst || 0) - n));
    const ids = [...new Set(addrs.map(a => a.propid).filter(Boolean))].slice(0, 12);
    if (ids.length) rows = await q(`propid IN (${ids.join(",")})`);
  }
  return rows.filter(r => r._geom && r._geom.rings).map(nswRow);
}

function parseAddress(text) {
  let s = String(text).toUpperCase().replace(/[.,]/g, " ").replace(/\b(WESTERN AUSTRALIA|NEW SOUTH WALES|VICTORIA|QUEENSLAND|SOUTH AUSTRALIA|TASMANIA)\b/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/\s+\d{4}$/, "").replace(/\s+(WA|NSW|VIC|QLD|SA|TAS)$/, "").replace(/\s+\d{4}$/, "").trim();
  let tokens = s.split(" ");
  let suburb = null;
  for (let n = Math.min(4, tokens.length - 1); n >= 1; n--) {
    const cand = tokens.slice(-n).join(" ");
    if (SUBURB_NAMES.has(cand)) { suburb = cand; tokens = tokens.slice(0, -n); break; }
  }
  let rest = tokens.join(" ")
    .replace(/^(UNIT|APARTMENT|APT|VILLA|TOWNHOUSE|FLAT|SUITE|U)\s*(\d+[A-Z]?)\s*\/?\s*/, "$2/")
    .replace(/\s*\/\s*/g, "/");
  tokens = rest.split(" ").filter(Boolean);
  let unit = null, num = null, lot = null;
  if (tokens.length && /^\d/.test(tokens[0])) {
    const m = tokens[0].match(/^(?:(\d+[A-Z]?)\/)?(\d+[A-Z]?)(?:-\d+[A-Z]?)?$/);
    if (m) { unit = m[1] || null; num = m[2]; tokens.shift(); }
  } else if (tokens[0] === "LOT" && /^\d+$/.test(tokens[1] || "")) { lot = tokens[1]; tokens = tokens.slice(2); }
  let type = null;
  if (tokens.length > 1 && STREET_TYPES[tokens[tokens.length - 1]]) type = STREET_TYPES[tokens.pop()];
  return { unit, num, lot, street: tokens.join(" "), type, suburb };
}

async function findAddress() {
  const box = $("addrResults"), text = $("addrInput").value.trim();
  if (!text) return;
  const p = parseAddress(text);
  if (!p.suburb) { box.innerHTML = T(`<p class="hint error">没认出区域名。请在地址最后写上区域，${esc(R().addrExample.replace(/^地址，/, ""))}。</p>`, `<p class="hint error">Couldn't recognise the suburb. Please put the suburb at the end of the address, ${esc(R().addrExample.replace(/^Address, /, ""))}.</p>`); return; }
  if (!p.street) { box.innerHTML = T(`<p class="hint error">没认出街道名。</p>`, `<p class="hint error">Couldn't recognise the street name.</p>`); return; }
  box.innerHTML = T(`<p class="hint">查找中…</p>`, `<p class="hint">Searching…</p>`);
  try {
    let rows;
    if (state.region === "NSW") rows = await findAddressNSW(p);
    else if (state.region === "VIC") rows = await findAddressVIC(p);
    else if (state.region === "QLD") rows = await findAddressQLD(p);
    else if (state.region === "SA") rows = await findAddressSA(p);
    else if (state.region === "TAS") rows = await findAddressTAS(p);
    else {
      const base = `locality='${sq(p.suburb)}'`;
      const q = where => slip(LY.address, { where, outFields: ADDR_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 1000 });
      rows = await q(`${base} AND road_name='${sq(p.street)}'`);
      if (!rows.length) rows = await q(`${base} AND road_name LIKE '${sq(p.street.slice(0, Math.max(3, p.street.length - 2)))}%'`);
    }
    rows = rows.filter(r => (r._geom && r._geom.rings) || r._pt);
    const n = p.num ? parseInt(p.num, 10) : null;
    const score = r => {
      let s = 0;
      if (p.type && r.road_type === p.type) s += 2;
      if (r.road_name === p.street) s += 4;
      const a = parseInt(r.road_number_1, 10), b = parseInt(r.road_number_2, 10);
      if (p.num && String(r.road_number_1) === p.num) s += 20;
      else if (n != null && b && n >= a && n <= b) s += 15;
      if (p.lot && r.lot_number === p.lot) s += 20;
      return s;
    };
    const dist = r => n == null ? 0 : Math.abs((parseInt(r.road_number_1, 10) || 9999) - n);
    rows.sort((x, y) => score(y) - score(x) || dist(x) - dist(y));
    const exact = rows.filter(r => score(r) >= 15);
    const shown = (exact.length ? exact : rows).slice(0, 8);
    if (!shown.length) { box.innerHTML = T(`<p class="hint error">在 ${esc(titleCase(p.suburb))} 没找到这个地址。检查一下拼写（街道类型如 St、Rd 也写上），或者在地图上点那个位置。</p>`, `<p class="hint error">Couldn't find this address in ${esc(titleCase(p.suburb))}. Check the spelling (include the street type, such as St or Rd), or click the spot on the map.</p>`); return; }
    const sameAddr = new Set(shown.map(r => formatAddress(r))).size < shown.length;
    box.innerHTML = (exact.length ? "" : T(`<p class="hint">没有找到完全一样的门牌号，最接近的是：</p>`, `<p class="hint">No exact street number found; the closest are:</p>`)) +
      shown.map((r, i) => `<div class="result"><span>${esc(formatAddress(r, p.unit))} <span class="hint">· ${state.region === "SA" ? (r.strataLots ? T("有单位地址 · ", "has unit addresses · ") : "") : r.strataLots > 1 ? T(`strata，${r.strataLots} 个单位 · `, `strata, ${r.strataLots} units · `) : ""}${r._geom ? T(`地块约 ${Math.round(ringArea(mainRing(r._geom))).toLocaleString()} m²`, `lot about ${Math.round(ringArea(mainRing(r._geom))).toLocaleString()} m²`) : T("没有公开的地块边界", "no public lot boundary")}</span></span>` +
        `<button class="btn small primary" type="button" data-pick="${i}">${T("加入", "Add")}</button></div>`).join("") +
      (sameAddr ? T(`<p class="hint">同一个门牌有几块相连的地，选房子所在的那块（通常面积和房源写的接近）。</p>`, `<p class="hint">Several joined lots share this street number; pick the one the house is on (usually the one whose size matches the listing).</p>`) : "");
    box.onclick = e => {
      const b = e.target.closest("button[data-pick]"); if (!b) return;
      box.innerHTML = ""; $("addrInput").value = "";
      addCandidate(shown[+b.dataset.pick], p.unit);
    };
  } catch (err) {
    box.innerHTML = `<p class="hint error">${T("查找失败：", "Search failed: ")}${esc(err.message)}</p>`;
  }
}

async function addCandidate(row, unit) {
  unit = unit || row.unit || null;
  const dup = state.candidates.find(c => c.landId === row.land_id && (c.unit || null) === unit);
  if (dup) { focusCard(dup.id); return; }
  const site = siteFromRow(row);
  const c = { id: Date.now().toString(36), no: state.candidates.length + 1, region: state.region, address: formatAddress(row, unit), suburb: titleCase(row.locality),
              postcode: row.postcode || postcodeFor(row.locality, site.pt), unit: unit || row.unit || null, landId: row.land_id, strataLots: row.strataLots || null,
              pt: site.pt, ring: site.ring, area: site.area, addedAt: today(), price: null, type: null, beds: null, baths: null, cars: null,
              land: null, strataFee: null, url: "", note: "", checks: null, checkedAt: null };
  state.candidates.push(c);
  renumber(bucket());   // 接在最后（编号 = 现在一共几间）
  saveState(); renderCandidates(); drawCandidates();
  showCandidateOnMap(c.id, true);
  focusCard(c.id);
  await recheck(c.id);
}
async function recheck(id) {
  const c = state.candidates.find(x => x.id === id); if (!c) return;
  const region = c.region || state.region;
  c.checks = null; c.fengshui = null; renderCandidates(); drawCandidates();
  ensureSa2(c);
  // 查完一项就先显示一项（某个政府图层卡住时，只有那一行等着，其他的照常出来；"符合 / 不符合"等全部查完才判断）
  partialChecks.set(id, {});
  let paint = null;
  const res = await runChecks({ pt: c.pt, ring: c.ring, area: c.area, units: c.strataLots || 0, unit: c.unit }, null, c, (cid, r) => {
    const p = partialChecks.get(id); if (!p) return;
    p[cid] = r;
    if (state.region === region) { clearTimeout(paint); paint = setTimeout(renderCandidates, 120); }
  }, region);
  clearTimeout(paint);
  partialChecks.delete(id);
  // 查的时候可能已经换了州或买 / 租：直接在原州的候选房源里写回，避免结果丢失、卡片永久停在“查询中…”；正在显示的才重画
  const live = findCand(region, id); if (!live) return;
  live.checks = res; live.checkedAt = today(); live.checkedLang = GEP.lang;   // 检查结果的文字是哪种语言
  saveState();
  if (state.candidates.includes(live)) {
    renderCandidates(); drawCandidates();
    if (popupCandId === id && candPopup && candPopup.isOpen()) showCandidateOnMap(id, false);
  }
  refreshFengshui(id, region);   // 其他检查都显示出来以后，再在后台查风水
}
// 只补查还没有结果的那几项（其他的结果不动）
async function fillMissingChecks(id) {
  const c = state.candidates.find(x => x.id === id); if (!c || !c.checks) return;
  const region = c.region || state.region;
  const ids = activeChecks(region).filter(d => !d.live && !c.checks[d.id]).map(d => d.id);
  if (!ids.length) return;
  partialChecks.set(id, {});
  const res = await runChecks({ pt: c.pt, ring: c.ring, area: c.area, units: c.strataLots || 0, unit: c.unit }, ids, c, (cid, r) => {
    const p = partialChecks.get(id); if (p) p[cid] = r;
    if (state.region === region) renderCandidates();
  }, region);
  partialChecks.delete(id);
  const live = findCand(region, id); if (!live || !live.checks) return;
  Object.assign(live.checks, res);
  saveState();
  if (state.candidates.includes(live)) renderCandidates();
}
let focusedId = null;   // 最近加入或点选的候选房源，卡片加个框
function focusCard(id) {
  focusedId = id;
  requestAnimationFrame(() => {
    const el = document.getElementById("cand-" + id); if (!el) return;
    document.querySelectorAll(".cand.focus").forEach(x => x.classList.remove("focus"));
    el.classList.add("focus");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function factsLine(c) {
  const bits = [];
  if (c.price != null) bits.push(isRent() ? rentLabel(c.price) : money(c.price) + (GEP.en ? "" : "（" + wan(c.price) + "）"));
  if (c.type) bits.push(TYPES[c.type]);
  const rooms = [c.beds != null ? c.beds + T(" 卧", " bed") : "", c.baths != null ? c.baths + T(" 浴", " bath") : "", c.cars != null ? c.cars + T(" 车位", " car") : ""].filter(Boolean).join(" ");
  if (rooms) bits.push(rooms);
  if (c.land != null) bits.push(T("土地 ", "land ") + m2(c.land) + " m²");
  if (c.floor != null) bits.push(T("建筑总面积 ", "total floor area ") + m2(c.floor) + " m²");
  if (c.internal != null) bits.push(T("室内 ", "internal ") + m2(c.internal) + " m²");
  const isStrata = c.checks && c.checks.strata && c.checks.strata.flag;
  // 有官方登记面积（「面积」一项查到的）就用它，没有就用按地块边界算的
  const ar = c.checks && c.checks.area, lotM2 = ar && ar.land ? ar.land : c.area, exact = !!(ar && ar.official);
  if (lotM2) bits.push((isStrata ? T(`整块地（多户共用）${exact ? "" : "约 "}`, `whole site (shared) ${exact ? "" : "about "}`) : T(`地块${exact ? " " : "约 "}`, `lot ${exact ? "" : "about "}`)) + m2(lotM2) + " m²");
  if (c.strataFee != null) bits.push(T("Strata 费 ", "Strata levy ") + money(c.strataFee) + T(" / 季度", " / quarter"));
  const line = bits.join(" · ");   // 英文：句首大写（"Lot about 885 m²"）
  return (GEP.en ? line.charAt(0).toUpperCase() + line.slice(1) : line) || T("还没填价格、房型等信息", "No price, type or other details yet");
}

// 土地面积：自己填的优先；没填时独立产权用查到的（官方登记或按边界算）；strata 的土地是共用的，不算
function landFor(c) {
  if (c.land != null) return c.land;
  const st = c.checks && c.checks.strata, ar = c.checks && c.checks.area;
  return st && st.flag === false ? (ar && ar.land) || c.area || null : null;
}
// 每平米价格一行：按土地、建筑总面积、室内面积，和室内占建筑总面积的比例（只是计算，不是估价）
function perM2Line(c) {
  const land = landFor(c), bits = [];
  if (c.price && !isRent()) {   // 租房的周租不算每平米
    if (land) bits.push(T(`土地每平米 <b>${money(c.price / land)}</b>`, `<b>${money(c.price / land)}</b> per m² of land`));
    if (c.floor) bits.push(T(`建筑每平米 <b>${money(c.price / c.floor)}</b>`, `<b>${money(c.price / c.floor)}</b> per m² of floor area`));
    if (c.internal) bits.push(T(`室内每平米 <b>${money(c.price / c.internal)}</b>`, `<b>${money(c.price / c.internal)}</b> per m² inside`));
  }
  if (c.floor && c.internal) bits.push(T(`室内占建筑总面积 <b>${Math.round(c.internal / c.floor * 100)}%</b>`, `internal is <b>${Math.round(c.internal / c.floor * 100)}%</b> of the total floor area`));
  if (!bits.length) return "";
  return `<div class="loanline perm2">${bits.join(" · ")} <a href="#areaCard">${T("怎么看 ↓", "How to read this ↓")}</a></div>`;
}

// 主要三项（strata、洪水、山火）：大方框，带说明
function checkRow(def, r) {
  r = r || { level: "pending", text: T("查询中…", "Checking…") };
  // 「#」开头的是这一页里的位置（例如面积说明），不开新窗口
  const links = (r.links || []).map(l => l.u.startsWith("#") ? `<a class="lnk" href="${esc(l.u)}">${esc(l.t)}</a>`
    : `<a class="lnk" href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t)} ↗</a>`).join("");
  return `<div class="chk ${r.level}"><span class="ic" aria-label="${LEVEL[r.level][1]}">${LEVEL[r.level][0]}</span>` +
    `<div><b>${def.name}</b><span class="txt">${esc(r.text)}</span>${r.spark || ""}${r.detail ? `<small>${esc(r.detail)}</small>` : ""}${links}</div></div>`;
}
// 其他项：一行一项；需要注意或有风险时才显示说明
function checkLine(def, r) {
  r = r || { level: "pending", text: T("查询中…", "Checking…") };
  const showDetail = r.detail && (r.level === "warn" || r.level === "bad");
  return `<div class="chk2 ${r.level}"><span class="ic" aria-label="${LEVEL[r.level][1]}">${LEVEL[r.level][0]}</span>` +
    `<b>${def.name}</b><span class="txt">${esc(r.text)}</span>${showDetail ? `<small>${esc(r.detail)}</small>` : ""}</div>`;
}

function candCard(c, sc) {
  const ev = evaluate(c);
  const verdict = !c.checks ? `<span class="verdict">… ${T("查询中", "checking")}</span>`
    : ev.ok ? `<span class="verdict pass"><span class="ic">✓</span>${c.price == null ? (isRent() ? T("符合已知条件（租金还没填）", "Matches what we know (no rent yet)") : T("符合已知条件（价格还没填）", "Matches what we know (no price yet)")) : T("符合条件", "Matches")}</span>`
            : `<span class="verdict fail"><span class="ic">✗</span>${T("不符合：", "Doesn't match: ")}${esc(ev.why.join(T("、", ", ")))}</span>`;
  const get = def => resultOf(def, c);
  const mains = activeChecks().filter(d => d.main && d.id !== "area"), areaDef = checkDef("area");
  if (areaDef) mains.splice(mains.findIndex(d => d.id === "strata") + 1, 0, areaDef);   // 「面积」放在 strata 后面
  const checks = `<div class="checks">${mains.map(d => checkRow(d, get(d))).join("")}</div>` +
                 `<div class="checks2">${activeChecks().filter(d => !d.main).map(d => checkLine(d, get(d))).join("")}</div>`;
  const allDetails = c.checks ? activeChecks().map(d => [d, get(d)]).filter(([, r]) => r && r.detail)
    .map(([d, r]) => `<li><b>${d.name}</b>${T("：", ": ")}${esc(r.detail + (r.more ? "\n" + r.more : ""))}</li>`).join("") : "";
  const ln = isRent() ? null : loanFor(c.price);
  const loanLine = isRent() ? rentLine(c) : ln ? `<div class="loanline">${T(`贷款（首付 ${state.loan.depositPct}%、利率 ${ln.rate}%、${state.loan.years} 年）：每月约 <b>${money(ln.monthly)}</b> · 印花税 <b>${money(ln.duty)}</b> · 前期现金约 <b>${money(ln.cash)}</b>`,
      `Loan (${state.loan.depositPct}% deposit, ${ln.rate}% interest, ${state.loan.years} years): about <b>${money(ln.monthly)}</b> a month · stamp duty <b>${money(ln.duty)}</b> · upfront cash about <b>${money(ln.cash)}</b>`)}${ownLine(ln, c)}
      <button class="btn small" type="button" data-act="loan">${T("详细计算 ↓", "Full calculation ↓")}</button></div>` : "";
  const typeOpts = `<option value="">—</option>` + Object.entries(TYPES).map(([v, t]) => `<option value="${v}"${c.type === v ? " selected" : ""}>${t}</option>`).join("");
  const val = v => v == null ? "" : esc(v);
  return `<div class="cand${c.id === focusedId ? " focus" : ""}" id="cand-${esc(c.id)}" data-id="${esc(c.id)}">
    <div class="cand-head">
      <div class="cand-title"><span class="no">${c.no}</span><h3>${esc(c.address)}</h3></div>
      ${verdict}
    </div>
    <div class="facts">${esc(factsLine(c))}</div>
    ${perM2Line(c)}
    ${scoreLine(sc || candScore(c))}
    ${checks}
    ${loanLine}
    <details${editOpen.has(c.id) ? " open" : ""} data-edit>
      <summary>${T("填写 / 修改房源信息", "Add or edit property details")}</summary>
      <div class="edit-grid">
        <label>${isRent() ? T("每周租金（例如 650）", "Rent per week (e.g. 650)") : T("价格（可写 72万）", "Price (e.g. 720000 or 720k)")}<input data-f="price" value="${c.price != null ? c.price : ""}" inputmode="decimal"></label>
        <label>${T("房型", "Type")}<select data-f="type">${typeOpts}</select></label>
        <label>${T("卧室", "Bedrooms")}<input data-f="beds" type="number" min="0" value="${val(c.beds)}"></label>
        <label>${T("浴室", "Bathrooms")}<input data-f="baths" type="number" min="0" value="${val(c.baths)}"></label>
        <label>${T("车位", "Car spaces")}<input data-f="cars" type="number" min="0" value="${val(c.cars)}"></label>
        <label>${T("土地面积 m²", "Land size m²")}<input data-f="land" inputmode="decimal" value="${val(c.land)}"></label>
        <label>${T("建筑总面积 m²（含车库等）", "Total floor area m² (incl. garage)")}<input data-f="floor" inputmode="decimal" value="${val(c.floor)}" placeholder="${T("可写 30 squares", "or e.g. 30 squares")}"></label>
        <label>${T("室内居住面积 m²", "Internal living area m²")}<input data-f="internal" inputmode="decimal" value="${val(c.internal)}"></label>
        ${isRent() ? "" : `<label>${T("Strata 费（每季度）", "Strata levy (per quarter)")}<input data-f="strataFee" inputmode="decimal" value="${val(c.strataFee)}"></label>`}
        <label class="wide">${T("房源链接", "Listing link")}<input data-f="url" value="${esc(c.url)}" placeholder="https://www.domain.com.au/…"></label>
        <label class="wide">${T("备注", "Notes")}<textarea data-f="note" rows="2">${esc(c.note)}</textarea></label>
      </div>
    </details>
    ${allDetails ? `<details><summary>${T(`全部说明（查询日期 ${esc(c.checkedAt || "")}）`, `All notes (checked ${esc(c.checkedAt || "")})`)}</summary><ul class="notes">${allDetails}</ul></details>` : ""}
    <div class="cand-actions">
      <button class="btn small" type="button" data-act="map">${T("在地图上看", "Show on map")}</button>
      ${c.url ? `<a class="btn small" href="${esc(c.url)}" target="_blank" rel="noopener">${T("房源链接", "Listing")} ↗</a>` : ""}
      ${FS_READY ? `<a class="btn small" href="fengshui.html?hh=${encodeURIComponent(c.id)}">${T("风水详情 →", "Feng shui details →")}</a>` : ""}
      <button class="btn small" type="button" data-act="recheck">${T("重新检查", "Check again")}</button>
      <button class="btn small" type="button" data-act="delete">${T("删除", "Remove")}</button>
    </div>
    ${CHECKS.some(x => x.later) ? `<div class="later-row">${T("以后添加：", "Coming later: ")}${CHECKS.filter(x => x.later).map(x => `<span class="later-tag">${x.name}</span>`).join("")}</div>` : ""}
  </div>`;
}

const editOpen = new Set();
let renderPending = false, lastArSig = "";
function renderCandidates() {
  // 正在某个输入框里打字时先不重画（否则打到一半的字会丢），离开输入框后再画
  const ae = document.activeElement;
  if (ae && $("candList").contains(ae) && ae.matches("input, textarea, select")) { renderPending = true; return; }
  renderPending = false;
  const list = state.candidates.map(c => ({ c, ev: evaluate(c), sc: candScore(c) }));
  const nMatch = list.filter(x => x.c.checks && x.ev.ok).length;
  $("candCount").textContent = state.candidates.length ? T(`（${state.candidates.length} 个，${nMatch} 个符合条件）`, `(${state.candidates.length}, ${nMatch} matching)`) : "";
  let shown = state.ui.onlyMatch ? list.filter(x => x.ev.ok) : list;
  const s = state.ui.sort;
  // 按综合分：预算内（或没设预算）的在前，没填价格的其次，超预算的最后；同一组里分数高的在前
  const grp = x => x.sc.over > 0 ? 2 : !(x.c.price > 0) && state.criteria.maxPrice ? 1 : 0;
  shown = shown.slice().sort((a, b) =>
    s === "score" ? (grp(a) - grp(b)) || ((b.sc.score ?? -1) - (a.sc.score ?? -1)) || a.c.no - b.c.no :
    s === "price" ? (a.c.price > 0 ? a.c.price : Infinity) - (b.c.price > 0 ? b.c.price : Infinity) :
    s === "match" ? (b.ev.ok - a.ev.ok) || a.c.no - b.c.no :
    s === "fengshui" ? ((b.c.fengshui && b.c.fengshui.fs ? b.c.fengshui.fs.std : -1) - (a.c.fengshui && a.c.fengshui.fs ? a.c.fengshui.fs.std : -1)) || a.c.no - b.c.no :
    a.c.no - b.c.no);
  const arSig = state.region + "|" + state.tenure + "|" + state.candidates.map(c => `${c.id}:${c.no}:${c.address}:${c.land ?? ""}:${c.area ?? ""}:${c.floor ?? ""}:${c.internal ?? ""}`).join(";");
  if (arSig !== lastArSig) { lastArSig = arSig; renderAreaCalc(); }   // 候选房源增删、重排或改面积后，⑤ 的「从候选带入」跟着变
  $("candList").innerHTML = shown.length ? shown.map(x => candCard(x.c, x.sc)).join("")
    : `<div class="empty">${state.candidates.length ? T("没有符合条件的房源。", "No homes match.") : T("还没有候选房源。在上面输入地址，或在地图上点一个房子。", "No shortlisted homes yet. Enter an address above, or click a house on the map.")}</div>`;
}

function wireCandidates() {
  $("addrFind").addEventListener("click", findAddress);
  $("addrInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); findAddress(); } });
  $("onlyMatch").checked = state.ui.onlyMatch;
  $("sortBy").value = state.ui.sort;
  $("onlyMatch").addEventListener("change", e => { state.ui.onlyMatch = e.target.checked; saveState(); renderCandidates(); });
  $("sortBy").addEventListener("change", e => { state.ui.sort = e.target.value; saveState(); renderCandidates(); });
  // 综合分算哪几项（勾选框在「综合分算哪几项、怎么算」里）
  $("scoreFactors").addEventListener("change", () => { const [fl, key] = candFactors(); state.ui[key] = saveFactors(fl, key, $("scoreFactors")); saveState(); renderCandidates(); });   // 买房存 scoreB，租房存 scoreBR

  const list = $("candList");
  list.addEventListener("focusout", () => setTimeout(() => { if (renderPending) renderCandidates(); }, 0));
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest(".cand").dataset.id, act = b.dataset.act;
    if (act === "map") { showCandidateOnMap(id, true); $("map").scrollIntoView({ behavior: "smooth", block: "center" }); }
    if (act === "recheck") recheck(id);
    if (act === "delete") {
      const c = state.candidates.find(x => x.id === id);
      if (c && confirm(T(`从候选清单删除「${c.address}」？`, `Remove "${c.address}" from your shortlist?`))) {
        state.candidates = state.candidates.filter(x => x.id !== id);
        renumber(bucket());   // 后面的往前补上编号（接力，不留空号）
        if (FS_READY) FS.setHhOverride(id, null);   // 风水页给这间房调过的朝向也一起删掉
        if (state.loan.from === id) {
          state.loan.from = null;
          for (const k of ["grv", "rates", "water", "levy", "ins", "rentWk"]) state.loan[k] = null;
        }
        saveState(); renderCandidates(); drawCandidates(); renderLoan();
        if (lotLayer) lotLayer.clearLayers();
        if (map) map.closePopup();
      }
    }
    if (act === "loan") {
      const c = state.candidates.find(x => x.id === id);
      if (isRent()) {   // 租房：④ 租房成本按这间的周租算
        if (c && c.price) { state.rentCost.rent = c.price; saveState(); renderRentCost(); }
        $("rentCard").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (c && c.price) {
        state.loan.price = c.price; state.loan.land = c.type === "land";
        // 持有成本：换了一间房，上一间自己的数字（GRV、市政费、水费、strata 费、保险、租金）不再适用；strata 按这间的检查结果
        if (state.loan.from !== c.id) for (const k of ["grv", "rates", "water", "levy", "ins", "rentWk"]) state.loan[k] = null;
        state.loan.from = c.id;
        state.loan.strata = candStrata(c) === true;
        saveState(); renderLoan();
      }
      $("loanCard").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  list.addEventListener("toggle", e => {
    if (!e.target.matches("details[data-edit]")) return;
    const id = e.target.closest(".cand").dataset.id;
    if (e.target.open) editOpen.add(id); else editOpen.delete(id);
  }, true);
  list.addEventListener("change", e => {
    const f = e.target.dataset.f; if (!f) return;
    const c = state.candidates.find(x => x.id === e.target.closest(".cand").dataset.id); if (!c) return;
    const v = e.target.value;
    if (f === "price") { const pm = isRent() ? parseRent(v) : parseMoney(v); c[f] = pm > 0 ? pm : null; }
    else if (f === "strataFee") c[f] = parseMoney(v);
    else if (["beds", "baths", "cars"].includes(f)) c[f] = numOrNull(v);
    else if (["land", "floor", "internal"].includes(f)) c[f] = parseArea(v);   // 可以写 30 squares、2000 sqft、60坪 等，存成平方米
    else if (f === "type") c[f] = v || null;
    else c[f] = v.trim();
    if (c.id === state.loan.from) {
      if (f === "price" && c.price) state.loan.price = c.price;
      if (f === "type") { state.loan.land = c.type === "land"; state.loan.strata = candStrata(c) === true; }
      if (f === "strataFee") { state.loan.levy = null; if (c.strataFee > 0) state.loan.strata = true; }
    }
    saveState(); renderCandidates(); drawCandidates();
    if (c.id === state.loan.from || f === "strataFee" || f === "type" || f === "price") renderLoan();
  });

  // 导出 / 导入备份
  $("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "ge_p_househunt", version: 2, exported: new Date().toISOString(), ...state }, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = T(`找房备份-${today()}.json`, `home-finder-backup-${today()}.json`);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $("importFile").addEventListener("change", async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== "ge_p_househunt") throw new Error(T("这不是找房备份文件", "This isn't a Home finder backup file"));
      // 新格式按州分开（regions）；旧格式只有西澳
      const incoming = data.regions || (Array.isArray(data.candidates) ? { WA: { criteria: data.criteria, candidates: data.candidates } } : null);
      if (!incoming) throw new Error(T("备份文件里没有候选房源", "There are no shortlisted homes in the backup file"));
      let added = 0;
      for (const code of Object.keys(REGIONS)) {
        const src = incoming[code];
        if (!src) continue;
        // 买房的一份，和租房的一份（2026-12-07 以后的备份才有 rent）
        for (const [from, dst, rent] of [[src, state.regions[code], false], [src.rent, state.regions[code].rent, true]]) {
          if (!from) continue;
          for (const c of from.candidates || []) {
            if (dst.candidates.some(x => x.landId === c.landId && (x.unit || null) === (c.unit || null))) continue;
            dst.candidates.push({ ...c, region: code, no: dst.candidates.length + 1 }); added++;
          }
          renumber(dst);   // 导入的接在已有的后面，连续编号
          if (!dst.criteria.suburbs.length && from.criteria) dst.criteria = mergeBucket({ criteria: { ...dst.criteria, ...from.criteria } }, rent).criteria;
        }
      }
      saveState(); resetBudgetShown(); renderCriteria(); renderLinks(); renderCompare(); renderCandidates(); drawCandidates(); drawSuburbs(true); renderBudget(); renderLoan(); renderRentCost(); renderAreaCalc();
      alert(T(`已导入 ${added} 个候选房源（所有州、买房和租房合计）。`, `Imported ${added} shortlisted home${added === 1 ? "" : "s"} (all states, buying and renting).`));
    } catch (err) { alert(T("导入失败：", "Import failed: ") + err.message); }
    e.target.value = "";
  });
}

// ============================================================
//  ④ 贷款和买房成本
// ============================================================
// WA 印花税（transfer duty），2026 年 5 月 7 日起的税率；"每 $100 或不足 $100" 按 $100 算
function transferDutyWA(v, o) {
  const per100 = (amount, rate) => Math.ceil(amount / 100) * rate;
  const general = x => {
    const B = [[120000, 0, 1.90, 0], [150000, 2280, 2.85, 120000], [360000, 3135, 3.80, 150000], [725000, 11115, 4.75, 360000], [Infinity, 28453, 5.15, 725000]];
    for (const [cap, base, rate, from] of B) if (x <= cap) return base + per100(x - from, rate);
  };
  if (o.firstHome && o.ppr) {
    if (o.land) {
      if (v <= 450000) return { amount: 0, rule: T("首次置业：空地 $45 万以下免印花税", "First home buyer: no duty on vacant land up to $450k") };
      if (v <= 550000) return { amount: per100(v - 450000, 20.14), rule: T("首次置业：空地 $45–55 万有减免", "First home buyer: reduced duty on vacant land $450k–$550k") };
    } else {
      if (v <= 600000) return { amount: 0, rule: T("首次置业：$60 万以下免印花税", "First home buyer: no duty up to $600k") };
      if (v <= 800000) return { amount: per100(v - 600000, 16.15), rule: T("首次置业：$60–80 万有减免", "First home buyer: reduced duty $600k–$800k") };
    }
  }
  if (o.ppr && v <= 200000) return { amount: v <= 120000 ? per100(v, 1.50) : 1800 + per100(v - 120000, 4.04), rule: T("自住且 $20 万以下的优惠税率", "Concessional rate for a home to live in up to $200k") };
  return { amount: general(v), rule: T("一般税率", "General rate") };
}
// 新州印花税（transfer duty），Revenue NSW 2026/27 财年税率（每年 7 月 1 日按通胀调整）
function transferDutyNSW(v, o) {
  const per100 = (amount, rate) => Math.ceil(amount / 100) * rate;
  const general = x => {
    const B = [[18000, 0, 1.25, 0], [38000, 225, 1.50, 18000], [103000, 525, 1.75, 38000], [387000, 1662, 3.50, 103000],
               [1290000, 11602, 4.50, 387000], [Infinity, 52237, 5.50, 1290000]];
    for (const [cap, base, rate, from] of B) if (x <= cap) return Math.max(20, base + per100(x - from, rate));
  };
  if (o.firstHome && o.ppr) {
    // 首次置业：全免到 $80 万（空地 $35 万），之后到 $100 万（空地 $45 万）按 Revenue NSW 公式递减
    const [free, upto] = o.land ? [350000, 450000] : [800000, 1000000];
    if (v <= free) return { amount: 0, rule: T(`首次置业：$${free / 10000} 万以下免印花税`, `First home buyer: no duty up to $${free / 1000}k`) };
    if (v < upto) return { amount: Math.max(0, general(v) - Math.round(((upto - v) / (upto - free)) * general(free))), rule: T(`首次置业：$${free / 10000}–${upto / 10000} 万有减免`, `First home buyer: reduced duty $${free / 1000}k–$${upto / 1000}k`) };
  }
  if (!o.land && v > 3870000) return { amount: 194137 + per100(v - 3870000, 7.00), rule: T("超过 $387 万的住宅按高价房税率", "Premium rate for homes over $3.87M") };
  return { amount: general(v), rule: T("一般税率（新州没有一般的自住优惠）", "General rate (NSW has no general concession for a home to live in)") };
}
// 维州印花税（land transfer duty），SRO 现行税率（2021 年 7 月起，不按年调整）
function transferDutyVIC(v, o) {
  const general = x => x <= 25000 ? x * 0.014 : x <= 130000 ? 350 + (x - 25000) * 0.024 : x <= 960000 ? 2870 + (x - 130000) * 0.06
                     : x <= 2000000 ? x * 0.055 : 110000 + (x - 2000000) * 0.065;
  // 自住（principal place of residence）且 $55 万以下：$13–55 万这一段税率低一些
  const ppr = x => x <= 130000 ? general(x) : x <= 440000 ? 2870 + (x - 130000) * 0.05 : 18370 + (x - 440000) * 0.06;
  const usePpr = o.ppr && !o.land && v <= 550000;
  const base = usePpr ? ppr(v) : general(v);
  if (o.firstHome && o.ppr) {
    // 维州首次置业：住宅和空地都是 $60 万以下免、$60–75 万按比例减免（SRO Victoria）
    const free = 600000, upto = 750000;
    if (v <= free) return { amount: 0, rule: T(`首次置业：$${free / 10000} 万以下免印花税`, `First home buyer: no duty up to $${free / 1000}k`) };
    if (v <= upto) return { amount: Math.round(base * (v - free) / (upto - free)), rule: T(`首次置业：$${free / 10000}–${upto / 10000} 万有减免`, `First home buyer: reduced duty $${free / 1000}k–$${upto / 1000}k`) };
  }
  return { amount: Math.round(base), rule: usePpr ? T("自住且 $55 万以下的优惠税率", "Concessional rate for a home to live in up to $550k") : T("一般税率", "General rate") };
}
// 昆州印花税（transfer duty），QRO 现行税率；"每 $100 或不足 $100" 按 $100 算
function transferDutyQLD(v, o) {
  const per100 = (amount, rate) => Math.ceil(amount / 100) * rate;
  const general = x => x <= 5000 ? 0 : x <= 75000 ? per100(x - 5000, 1.5) : x <= 540000 ? 1050 + per100(x - 75000, 3.5)
                     : x <= 1000000 ? 17325 + per100(x - 540000, 4.5) : 38025 + per100(x - 1000000, 5.75);
  // 自住（home concession）：前 $35 万按 1%
  const home = x => x <= 350000 ? per100(x, 1) : x <= 540000 ? 3500 + per100(x - 350000, 3.5)
                  : x <= 1000000 ? 10150 + per100(x - 540000, 4.5) : 30850 + per100(x - 1000000, 5.75);
  if (o.firstHome && o.ppr) {
    if (o.land) return { amount: 0, rule: T("首次置业买地自建：免印花税（2025 年 5 月 1 日起，不限价）", "First home buyer, land to build on: no duty (from 1 May 2025, no price cap)") };
    // 首次置业买二手房：自住税率减去一个固定额（$71 万以下 $17,350，之后每 $1 万少 $1,735，$80 万起没有）
    const cut = v < 710000 ? 17350 : v < 800000 ? 17350 - 1735 * Math.floor((v - 700000) / 10000) : 0;
    const amount = Math.max(0, home(v) - cut);
    return { amount, rule: T(amount === 0 ? "首次置业：$70 万以下免印花税（买新房不限价都免）" : cut ? "首次置业：$70–80 万有减免（买新房免）" : "自住税率（首次置业买新房免）", amount === 0 ? "First home buyer: no duty up to $700k (no duty on a new home at any price)" : cut ? "First home buyer: reduced duty $700k–$800k (no duty on a new home)" : "Home concession rate (no duty for first home buyers of a new home)") };
  }
  if (o.ppr && !o.land) return { amount: home(v), rule: T("自住（home concession）税率", "Home concession rate") };
  return { amount: general(v), rule: T("一般税率", "General rate") };
}
// 南澳印花税（stamp duty），RevenueSA 现行税率；南澳没有自住优惠
function transferDutySA(v, o) {
  const B = [[12000, 0, 1, 0], [30000, 120, 2, 12000], [50000, 480, 3, 30000], [100000, 1080, 3.5, 50000], [200000, 2830, 4, 100000],
             [250000, 6830, 4.25, 200000], [300000, 8955, 4.75, 250000], [500000, 11330, 5, 300000], [Infinity, 21330, 5.5, 500000]];
  const per100 = (amount, rate) => Math.ceil(amount / 100) * rate;
  const general = x => { for (const [cap, base, rate, from] of B) if (x <= cap) return Math.round(base + per100(x - from, rate)); };
  if (o.firstHome && o.ppr && o.land) return { amount: 0, rule: T("首次置业买地自建：免印花税（2024 年 6 月 6 日起，不限价）", "First home buyer, land to build on: no duty (from 6 June 2024, no price cap)") };
  return { amount: general(v), rule: T(o.firstHome ? "一般税率（首次置业只有买新房或买地才免；买新房免）" : "一般税率（南澳没有自住优惠）", o.firstHome ? "General rate (first home buyers pay no duty only on a new home or vacant land)" : "General rate (SA has no concession for a home to live in)") };
}
// 塔州印花税（property transfer duty），SRO Tasmania 现行税率（2013 年 10 月 21 日起没变）；"每 $100 或不足 $100" 按 $100 算；塔州没有自住优惠
function transferDutyTAS(v, o) {
  const per100 = (amount, rate) => Math.ceil(amount / 100) * rate;
  const B = [[3000, 50, 0, 0], [25000, 50, 1.75, 3000], [75000, 435, 2.25, 25000], [200000, 1560, 3.5, 75000], [375000, 5935, 4, 200000],
             [725000, 12935, 4.25, 375000], [Infinity, 27810, 4.5, 725000]];
  const general = x => { for (const [cap, base, rate, from] of B) if (x <= cap) return base + per100(x - from, rate); };
  return { amount: general(v), rule: o.firstHome ? T("一般税率（首次置业买二手房的免税 2026 年 6 月 30 日已结束）", "General rate (the first home buyer exemption for established homes ended on 30 June 2026)")
                                                 : T("一般税率（塔州没有自住优惠）", "General rate (Tasmania has no concession for a home to live in)") };
}
const transferDuty = (v, o) => state.region === "NSW" ? transferDutyNSW(v, o) : state.region === "VIC" ? transferDutyVIC(v, o)
  : state.region === "QLD" ? transferDutyQLD(v, o) : state.region === "SA" ? transferDutySA(v, o) : state.region === "TAS" ? transferDutyTAS(v, o) : transferDutyWA(v, o);
const defaultRate = () => (RATES && RATES.mortgage_variable_new && RATES.mortgage_variable_new.value) || 6.2;
function loanFor(price, override = {}) {
  if (!price) return null;
  const o = { ...state.loan, ...override };
  const rate = o.rate != null ? o.rate : defaultRate();
  const dep = price * o.depositPct / 100, loan = Math.max(0, price - dep), n = o.years * 12;
  const pay = r => { const m = r / 100 / 12; return m > 0 ? loan * m / (1 - Math.pow(1 + m, -n)) : loan / n; };
  const monthly = pay(rate);
  const d = transferDuty(price, o);
  // 第一年的利息和本金（每月还款一样，但前面大部分是利息，越往后本金越多）
  let bal = loan, int1 = 0;
  for (let i = 0; i < 12 && i < n; i++) { const it = bal * rate / 100 / 12; int1 += it; bal -= monthly - it; }
  return { price, rate, dep, loan, lvr: loan / price * 100, monthly, stress: pay(rate + 3), interest: monthly * n - loan,
           int1, prin1: monthly * Math.min(12, n) - int1,
           duty: d.amount, dutyRule: d.rule, cash: dep + d.amount + (o.other || 0) };
}
function renderLoan() {
  if (isRent()) return;   // 租房时这一块藏起来（换回买房时会重画）
  const o = state.loan;
  const price = o.price || state.criteria.maxPrice || 0;
  if (document.activeElement !== $("loanPrice")) $("loanPrice").value = o.price ? o.price.toLocaleString("en-US") : "";
  $("loanPrice").placeholder = state.criteria.maxPrice ? T("默认用最高价 ", "default: your maximum price ") + wan(state.criteria.maxPrice) : T("例如 75万", "e.g. 750k");
  $("loanPriceHint").textContent = price ? "= " + money(price) + (GEP.en ? "" : "（" + wan(price) + "）") : "";
  setSeg($("depositSeg"), o.depositPct);
  if (document.activeElement !== $("depositPct")) $("depositPct").value = o.depositPct;
  if (document.activeElement !== $("loanRate")) $("loanRate").value = o.rate != null ? o.rate : defaultRate();
  const r = RATES && RATES.mortgage_variable_new;
  $("rateHint").textContent = o.rate != null ? T("（你填的利率）", " (your rate)") :
    r ? T(`（默认：澳洲储备银行公布的 ${r.date.slice(0, 7)} 新贷款自住浮动利率平均值，请改成银行给你的利率）`, ` (default: the RBA's average variable rate on new owner-occupier loans for ${GEP.fmt.month(r.date.slice(0, 7))}; change it to the rate your bank offers you)`) : "";
  setSeg($("yearsSeg"), o.years);
  $("firstHome").checked = o.firstHome; $("ppr").checked = o.ppr;
  setSeg($("landSeg"), o.land ? "1" : "0");
  if (document.activeElement !== $("otherCost")) $("otherCost").value = o.other.toLocaleString("en-US");

  const ln = loanFor(price);
  if (!ln) {
    $("loanTiles").innerHTML = T(`<div class="empty">填上房价，或在候选房源里点「详细计算」。</div>`, `<div class="empty">Enter a price, or click "Full calculation" on a shortlisted home.</div>`);
    $("loanNotes").innerHTML = "";
    renderOwn(null);
    return;
  }
  const tile = (label, value, note) => `<div class="tile"><div class="label">${label}</div><div class="value">${value}</div><div class="note">${note}</div></div>`;
  $("loanTiles").innerHTML =
    tile(T("每月还款（本金 + 利息）", "Monthly repayment (principal + interest)"), money(ln.monthly), T(`每两周约 ${money(ln.monthly * 12 / 26)}`, `about ${money(ln.monthly * 12 / 26)} a fortnight`)) +
    tile(T("贷款金额", "Loan amount"), money(ln.loan), T(`贷款比例 LVR ${ln.lvr.toFixed(0)}%`, `LVR ${ln.lvr.toFixed(0)}%`)) +
    tile(T("印花税", "Stamp duty"), money(ln.duty), ln.dutyRule) +
    tile(T("前期需要的现金", "Upfront cash needed"), money(ln.cash), T(`首付 ${money(ln.dep)} + 印花税 + 其他费用`, `deposit ${money(ln.dep)} + stamp duty + other costs`));
  const notes = [
    T(`利率高 3%（${(ln.rate + 3).toFixed(2)}%）时每月约 ${money(ln.stress)}。银行审批时一般按比实际利率高 3% 来测算你还不还得起。`, `At a rate 3% higher (${(ln.rate + 3).toFixed(2)}%), about ${money(ln.stress)} a month. Banks usually test whether you could still repay at 3% above the actual rate.`),
    T(`${o.years} 年一共要付利息约 ${money(ln.interest)}（假设利率一直不变）。`, `Total interest over ${o.years} years: about ${money(ln.interest)} (assuming the rate never changes).`)
  ];
  if (ln.lvr > 80) notes.push(T("首付不到 20%，银行通常会收 LMI（贷款保险，可能几千到几万元，没有算在上面）。首次置业可了解联邦政府的 " +
    `<a href="https://www.housingaustralia.gov.au/home-guarantee-scheme" target="_blank" rel="noopener">5% 首付担保计划</a>（已取消收入与名额限制，仍设各地房价上限，免 LMI）以及共有产权 <b>Help to Buy</b>（最低 2% 首付，新房最高 40% / 二手房 30%，限澳洲公民及收入上限）。`,
    "With less than a 20% deposit, banks usually charge LMI (lenders mortgage insurance, from a few thousand to tens of thousands of dollars, not included above). First home buyers can look at the federal " +
    `<a href="https://www.housingaustralia.gov.au/home-guarantee-scheme" target="_blank" rel="noopener">5% Deposit Scheme</a> (income and place caps removed; city price caps still apply, avoids LMI) and shared-equity <b>Help to Buy</b> (2% min deposit, up to 40% new / 30% existing, Australian citizens only, income caps apply).`));
  if (o.firstHome && !o.ppr) notes.push(T("提示：各州首次置业免税/减免均要求自住，请勾选「自住」后再按首次置业测算。", "Note: state first-home duty concessions require owner-occupancy — tick 'Will live in it' to apply them."));
  const nsw = state.region === "NSW";
  if (o.firstHome) notes.push(state.region === "TAS"
    ? T("首次置业：买二手房的免印花税只适用于 2026 年 6 月 30 日或以前交割的，现在已经结束；买新房（或自建）可以申请 $20,000 的 " +
      `<a href="https://www.sro.tas.gov.au/first-home-owner" target="_blank" rel="noopener">首次置业补助（First Home Owner Grant）</a>（2026 年 7 月 1 日到 2027 年 6 月 30 日开始的交易，没有算在上面）。`,
      "First home buyers: the stamp duty exemption for established homes only applied to settlements up to 30 June 2026 and has ended; a new home (or building one) can get the $20,000 " +
      `<a href="https://www.sro.tas.gov.au/first-home-owner" target="_blank" rel="noopener">First Home Owner Grant</a> (for transactions starting between 1 July 2026 and 30 June 2027; not included above).`)
    : state.region === "SA"
    ? T("首次置业：买新房或买地自建，印花税全免、不限房价；新房还有 $15,000 的 " +
      `<a href="https://www.revenuesa.sa.gov.au/grants-and-concessions/first-home-owners" target="_blank" rel="noopener">首次置业补助（First Home Owner Grant）</a>（没有算在上面）。买二手房没有减免，上面的印花税是按买二手房算的。`,
      "First home buyers of a new home or land to build on pay no stamp duty at any price; a new home also gets the $15,000 " +
      `<a href="https://www.revenuesa.sa.gov.au/grants-and-concessions/first-home-owners" target="_blank" rel="noopener">First Home Owner Grant</a> (not included above). There is no concession for an established home; the duty above is for an established home.`)
    : state.region === "QLD"
    ? T("首次置业：买新房（全新或大翻新）或买地自建，印花税全免、不限房价；新房还有 $30,000 的 " +
      `<a href="https://qro.qld.gov.au/property-concessions-grants/first-home-grant/" target="_blank" rel="noopener">首次置业补助（First Home Owner Grant）</a>，房价上限 $75 万（没有算在上面）。上面的印花税是按买二手房算的。`,
      "First home buyers of a new (or substantially renovated) home or land to build on pay no stamp duty at any price; a new home also gets the $30,000 " +
      `<a href="https://qro.qld.gov.au/property-concessions-grants/first-home-grant/" target="_blank" rel="noopener">First Home Owner Grant</a> for homes up to $750k (not included above). The duty above is for an established home.`)
    : state.region === "VIC"
    ? T("首次置业：买新房或自建，可能还有 $10,000 的 " +
      `<a href="https://www.sro.vic.gov.au/first-home-owner" target="_blank" rel="noopener">首次置业补助（First Home Owner Grant）</a>，房价上限 $75 万（没有算在上面）。`,
      "First home buyers of a new home or building one may also get the $10,000 " +
      `<a href="https://www.sro.vic.gov.au/first-home-owner" target="_blank" rel="noopener">First Home Owner Grant</a> for homes up to $750k (not included above).`)
    : nsw
    ? T("首次置业：买新房或自建，可能还有 $10,000 的 " +
      `<a href="https://www.revenue.nsw.gov.au/grants-schemes/first-home-owner-new-homes-grant" target="_blank" rel="noopener">首次置业补助（First Home Owner (New Homes) Grant）</a>，新房上限 $60 万、房加地上限 $75 万（没有算在上面）。` +
      `$80–100 万之间的印花税减免是估算，准确数字用 <a href="https://www.apps09.revenue.nsw.gov.au/erevenue/calculators/fhba.php" target="_blank" rel="noopener">Revenue NSW 计算器</a>。`,
      "First home buyers of a new home or building one may also get the $10,000 " +
      `<a href="https://www.revenue.nsw.gov.au/grants-schemes/first-home-owner-new-homes-grant" target="_blank" rel="noopener">First Home Owner (New Homes) Grant</a>, for new homes up to $600k or house-and-land up to $750k (not included above). ` +
      `The duty concession between $800k and $1M is an estimate; for an exact figure use the <a href="https://www.apps09.revenue.nsw.gov.au/erevenue/calculators/fhba.php" target="_blank" rel="noopener">Revenue NSW calculator</a>.`)
    : T("首次置业：买新房或自建，可能还有 $10,000 的 " +
      `<a href="https://www.wa.gov.au/organisation/department-of-treasury-and-finance/first-home-owner-grant" target="_blank" rel="noopener">首次置业补助（FHOG）</a>，房价上限 $80 万（没有算在上面）。`,
      "First home buyers of a new home or building one may also get the $10,000 " +
      `<a href="https://www.wa.gov.au/organisation/department-of-treasury-and-finance/first-home-owner-grant" target="_blank" rel="noopener">First Home Owner Grant (FHOG)</a> for homes up to $800k (not included above).`));
  notes.push(state.region === "TAS" ? T("印花税按 SRO Tasmania 现行税率估算（塔州没有自住优惠）；外国买家另有 8% 附加税。准确数字用 " +
    `<a href="https://www.sro.tas.gov.au/property-transfer-duties" target="_blank" rel="noopener">SRO Tasmania 的计算器</a>。`,
    "Stamp duty is estimated with current SRO Tasmania rates (Tasmania has no concession for a home to live in); foreign buyers pay an extra 8% surcharge. For an exact figure use the " +
    `<a href="https://www.sro.tas.gov.au/property-transfer-duties" target="_blank" rel="noopener">SRO Tasmania calculator</a>.`)
    : state.region === "SA" ? T("印花税按 RevenueSA 现行税率估算（南澳没有自住优惠）；外国买家另有 7% 附加税。准确数字用 " +
    `<a href="https://www.revenuesa.sa.gov.au/stampduty/calculate-stamp-duty" target="_blank" rel="noopener">RevenueSA 计算器</a>。`,
    "Stamp duty is estimated with current RevenueSA rates (SA has no concession for a home to live in); foreign buyers pay an extra 7% surcharge. For an exact figure use the " +
    `<a href="https://www.revenuesa.sa.gov.au/stampduty/calculate-stamp-duty" target="_blank" rel="noopener">RevenueSA calculator</a>.`)
    : state.region === "QLD" ? T("印花税按 QRO 现行税率估算；外国买家另有 8% 附加税；2026 年 8 月 1 日起临时签证不能享受自住优惠。准确数字用 " +
    `<a href="https://qro.qld.gov.au/duties/transfer-duty/calculate/" target="_blank" rel="noopener">QRO 计算器</a>。`,
    "Stamp duty is estimated with current QRO rates; foreign buyers pay an extra 8% surcharge, and from 1 August 2026 temporary visa holders can't get the home concessions. For an exact figure use the " +
    `<a href="https://qro.qld.gov.au/duties/transfer-duty/calculate/" target="_blank" rel="noopener">QRO calculator</a>.`)
    : state.region === "VIC" ? T("印花税按 SRO Victoria 现行税率估算；外国买家另有 8% 附加税。准确数字用 " +
    `<a href="https://www.sro.vic.gov.au/buying-property/land-transfer-stamp-duty/land-transfer-stamp-duty-calculator" target="_blank" rel="noopener">SRO 计算器</a>。`,
    "Stamp duty is estimated with current SRO Victoria rates; foreign buyers pay an extra 8% surcharge. For an exact figure use the " +
    `<a href="https://www.sro.vic.gov.au/buying-property/land-transfer-stamp-duty/land-transfer-stamp-duty-calculator" target="_blank" rel="noopener">SRO calculator</a>.`)
    : nsw ? T("印花税按 Revenue NSW 2026/27 财年税率估算；外国买家另有 9% 附加税。",
    "Stamp duty is estimated with Revenue NSW 2026/27 rates; foreign buyers pay an extra 9% surcharge.")
                 : T("印花税按 WA Treasury 2026 年 5 月 7 日起的税率估算；外国买家另有 7% 附加税。",
    "Stamp duty is estimated with WA Treasury rates from 7 May 2026; foreign buyers pay an extra 7% surcharge."));
  if (o.land) notes.push(T("空地：没有房子可住，所以下面不算持有成本、不和租房比。空地每年也要交市政费；不自住还有 land tax。",
    "Vacant land: there's no home to live in, so ongoing costs and the buy-vs-rent comparison aren't shown. Land still pays council rates, and land tax if you don't live on it."));
  $("loanNotes").innerHTML = notes.map(n => `<li>${n}</li>`).join("");
  renderOwn(ln);
}
function wireLoan() {
  const changed = () => { saveState(); renderLoan(); renderCandidates(); };
  $("loanPrice").addEventListener("change", e => { state.loan.price = parseMoney(e.target.value) || 0; state.loan.from = ""; changed(); });
  onSeg($("depositSeg"), v => { state.loan.depositPct = +v; changed(); });
  $("depositPct").addEventListener("input", e => { const v = numOrNull(e.target.value); if (v != null) { state.loan.depositPct = Math.min(100, Math.max(0, v)); changed(); } });
  $("depositPct").addEventListener("change", e => { const v = numOrNull(e.target.value); if (v != null) state.loan.depositPct = Math.min(100, Math.max(0, v)); changed(); });
  // 利率只收 0–20%：负数或特别大的数当成填错；用 text+decimal 并在 input 时实时算、失焦时格式化，彻底避开 type="number" 吞小数点
  $("loanRate").addEventListener("input", e => { const v = numOrNull(e.target.value); if (v != null) { state.loan.rate = v === defaultRate() ? null : Math.min(20, Math.max(0, v)); changed(); } });
  $("loanRate").addEventListener("change", e => { const v = numOrNull(e.target.value); state.loan.rate = (v == null || v === defaultRate()) ? null : Math.min(20, Math.max(0, v)); changed(); });
  for (const id of ["loanPrice", "depositPct", "loanRate", "otherCost"]) {
    $(id).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
    $(id).addEventListener("blur", () => renderLoan());
  }
  onSeg($("yearsSeg"), v => { state.loan.years = +v; changed(); });
  $("firstHome").addEventListener("change", e => { state.loan.firstHome = e.target.checked; changed(); });
  $("ppr").addEventListener("change", e => { state.loan.ppr = e.target.checked; changed(); });
  onSeg($("landSeg"), v => { state.loan.land = v === "1"; changed(); });
  $("otherCost").addEventListener("change", e => { state.loan.other = parseMoney(e.target.value) || 0; changed(); });
}

// ============================================================
//  ④ 持有成本、买 / 租对比（2026-12-09 加入，在「贷款和买房成本」卡片下半部分）
//  用户说：「增加实际成本，比如每个月 council fee，每个月的水使用费，每个月的 strata fee（如果这个房子有 strata 的话），还有每年的平均维修费……
//  这样子才能区分出当下经济情况下，买房或者租房的优势/劣势」
//  西澳按 GRV（Landgate 估的年租金价值）算市政费、ESL、排污费、排水费。下面的数字每年 7 月 1 日会变，要更新（2026-12-09 查过 2026-27 年度）：
//  - Water Corporation 2026-27（watercorporation.com.au 的 Understanding your service charges / Understanding your water use charges）
//  - ESL 2026-27（dfes.wa.gov.au/emergency-services-levy）：第 1 类（珀斯都会区）每元 GRV 0.011033，最低 $113，独立住宅最高 $560
//  - 市政费：各市政府自己定。2026-27 住宅 GRV 税率（每元几分）和最低收费：Stirling 4.1688 / $1,039、Joondalup 4.345 / $995、Canning 4.103 / $1,188、
//    Wanneroo 5.139 / $1,206、Melville 5.656295 / $1,564.90、Rockingham 6.216 / $1,525（Joondalup、Rockingham、Wanneroo 是公告征求意见时的数字）→ 取 4.8 分、最低 $1,200
//  - land tax（不自住才交）：wa.gov.au「Land tax assessment」的税率表 + MRIT（都会区，超过 $30 万的部分 0.14%）
//  其他州没有找到统一的公开平均数，只给粗略估计（页面上写明「粗略」）
// ============================================================
const WA_WATER = { service: 305.05, sewer1: 0.03059, sewerCut: 30000, sewer2: 0.03946, sewerMin: 506.73, sewerMax: 1383.42,
                   drain: 0.00444, drainMin: 142.86, use: [[150, 2.108], [500, 2.809], [Infinity, 5.256]] };
const WA_ESL = { rate: 0.011033, min: 113, max: 560 };
const WA_COUNCIL = { rate: 0.048, min: 1200 };
// [到多少, 固定额, 超过部分每元, 从多少起算]
const WA_LAND_TAX = [[300000, 0, 0, 0], [420000, 300, 0, 0], [1000000, 300, 0.0025, 420000], [1800000, 1750, 0.009, 1000000],
                     [5000000, 8950, 0.018, 1800000], [11000000, 66550, 0.02, 5000000], [Infinity, 186550, 0.0267, 11000000]];
// 每年的粗略默认：市政费、水费（供水 + 排污 + 用水）、独立屋的房屋（建筑）保险。西澳的市政费、水费按 GRV 算，不用这里的
const OWN_ROUGH = { WA: { ins: 1800 }, NSW: { rates: 1500, water: 1550, ins: 2000 }, VIC: { rates: 2000, water: 1200, ins: 1800 },
                    QLD: { rates: 2000, water: 1600, ins: 2400 }, SA: { rates: 1900, water: 1300, ins: 1700 }, TAS: { rates: 1900, water: 1490, ins: 1700 } };
const OWN_LEVY = 3000;   // strata 费默认（每年）：各个 strata 差别很大
const RENT_CITY = { WA: "Perth", NSW: "Sydney", VIC: "Melbourne", QLD: "Brisbane", SA: "Adelaide", TAS: "Hobart" };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const waWaterUse = kl => { let left = kl, prev = 0, sum = 0; for (const [cap, p] of WA_WATER.use) { const q = Math.max(0, Math.min(left, cap - prev)); sum += q * p; left -= q; prev = cap; } return sum; };
const waLandTax = v => { for (const [cap, base, rate, from] of WA_LAND_TAX) if (v <= cap) return base + (rate ? (v - from) * rate : 0); return 0; };
const waMrit = v => v > 300000 ? (v - 300000) * 0.0014 : 0;
const defaultOpp = () => (RATES && RATES.cash_rate && RATES.cash_rate.value) || 4;
// 各大城市新租约周租中位数（房价页「租房」用的 data/rent/quarterly.csv，最新一季）：其他州「类似房子的租金」默认用它
let CITY_RENTS = null, cityRentsLoading = null;
function loadCityRents() {
  return cityRentsLoading || (cityRentsLoading = fetch("data/rent/quarterly.csv", { cache: "no-store" }).then(r => r.ok ? r.text() : "").catch(() => "").then(txt => {
    const out = {};
    for (const line of txt.trim().split("\n").slice(1)) {
      const [q, city, area, type, median, count] = line.split(",");
      if (!(+median > 0)) continue;
      const k = city + "|" + type;
      if (!out[k] || q > out[k].q) out[k] = { q, area, med: +median, n: +count };
    }
    CITY_RENTS = Object.keys(out).length ? out : null;
    return CITY_RENTS;
  }));
}
// 候选房源有没有 strata：先看用户显式填写的 strata 费（> 0 必有），再看 GIS strata 检查，没查到时看房型；不知道 = null
function candStrata(c) {
  if (c && c.strataFee > 0) return true;   // 「填写 / 修改房源信息」里填了每季度的 strata 费
  const st = c && c.checks && c.checks.strata;
  if (st && (st.level === "ok" || st.level === "warn")) return !!st.flag;
  return c && c.type === "unit" ? true : c && c.type === "house" ? false : null;
}
// 类似房子的周租（默认）：候选房源所在的区 → ① 所选区域 → 大珀斯（西澳按区的押金登记）；其他州用城市的新租约中位数
function similarRent(cand, strata) {
  if (state.region === "WA" && RENTS) {
    if (cand) { const r = suburbRent(cand.suburb, cand.postcode); if (r) return { wk: r.med, how: "sub", name: titleCase(cand.suburb), r }; }
    for (const s of state.criteria.suburbs) { const r = suburbRent(s.n, s.p, true); if (r) return { wk: r.med, how: "sub", name: s.n, r }; }
    const city = RENTS.city["5GPER"];
    if (city) return { wk: city.q[4], how: "city", name: T("大珀斯", "Greater Perth") };
  }
  const name = RENT_CITY[state.region];
  if (CITY_RENTS && state.region !== "WA") {
    const kind = strata ? "unit2" : "house3", x = CITY_RENTS[name + "|" + kind] || CITY_RENTS[name + "|all"];
    if (x) return { wk: x.med, how: "city", name: x.area, kind: CITY_RENTS[name + "|" + kind] ? kind : "all", q: x.q };
  }
  return null;
}
// GRV 默认：类似房子的周租 × 52，再退回到估值时（2024 年）的租金水平（大珀斯前 12 个月中位数 ÷ 近 12 个月中位数，没有时 0.93）
function grvBack() { const c = RENTS && RENTS.city["5GPER"]; return c && c.mp && c.q && c.q[4] ? c.mp / c.q[4] : 0.93; }
// 持有成本（每年）。c = 候选房源（候选卡片那一行用）；不给 = ④ 卡片上这间。
// 用户填的这间房自己的数字（GRV、市政费、水费、strata 费、保险、租金）只用在 ④ 卡片上的那间；维修 %、房子占比、用水量、存款利率、住几年是假设，都用
function ownFor(ln, c) {
  const o = state.loan, wa = state.region === "WA", rough = OWN_ROUGH[state.region] || OWN_ROUGH.WA;
  const mine = !c || c.id === o.from;
  const cand = c || (o.from && state.candidates.find(x => x.id === o.from)) || null;
  const strata = c && !mine ? candStrata(c) === true : !!o.strata;
  const pick = (k, def) => mine && o[k] != null ? o[k] : def;
  const def = {};
  const rentDef = similarRent(cand, strata);
  const rentWk = pick("rentWk", rentDef ? rentDef.wk : null);
  def.rentWk = rentDef ? rentDef.wk : null;
  const kl = o.kl != null ? o.kl : strata ? 150 : 250;
  // 把周租改成 0（例如只想隐藏买/租对比）时，不要顺带把西澳 GRV、市政费和水费清零，仍用默认周租推算 GRV
  const grvRent = rentWk > 0 ? rentWk : (rentDef ? rentDef.wk : null);
  def.grv = wa && grvRent ? Math.round(grvRent * 52 * grvBack() / 100) * 100 : null;
  const grv = wa ? pick("grv", def.grv) : null;
  const w = {};   // 西澳各项明细（提示里写）
  if (wa && grv > 0) {
    w.esl = clamp(grv * WA_ESL.rate, WA_ESL.min, WA_ESL.max);
    w.council = Math.max(WA_COUNCIL.min, grv * WA_COUNCIL.rate);
    w.sewer = clamp(Math.min(grv, WA_WATER.sewerCut) * WA_WATER.sewer1 + Math.max(0, grv - WA_WATER.sewerCut) * WA_WATER.sewer2, WA_WATER.sewerMin, WA_WATER.sewerMax);
    w.drain = Math.max(WA_WATER.drainMin, grv * WA_WATER.drain);
  } else if (wa) {
    w.esl = 0; w.council = 0; w.sewer = 0; w.drain = 0;
  }
  w.use = wa ? waWaterUse(kl) : 0;
  def.rates = wa ? (grv != null ? Math.round(w.council + w.esl) : null) : rough.rates;
  def.water = wa ? (grv != null ? Math.round((grv > 0 ? WA_WATER.service + w.sewer + w.drain : WA_WATER.service) + w.use) : null) : rough.water;
  def.levy = cand && cand.strataFee != null && cand.strataFee >= 0 ? cand.strataFee * 4 : OWN_LEVY;   // 候选房源填了每季度的 strata 费（含 $0）：× 4
  def.ins = strata ? 0 : rough.ins;
  const rates = pick("rates", def.rates) ?? 0, water = pick("water", def.water) ?? 0;
  const levy = strata ? (pick("levy", def.levy) ?? 0) : 0, ins = pick("ins", def.ins) ?? 0;
  const bld = o.bld != null ? o.bld : strata ? 70 : 40, maintPct = o.maint != null ? o.maint : strata ? 0.5 : 1;
  const maint = ln.price * bld / 100 * maintPct / 100;
  const landVal = ln.price * (1 - bld / 100);
  const ltax = wa && !o.ppr ? waLandTax(landVal) + waMrit(landVal) : 0;
  const year = rates + water + levy + ins + maint + ltax;
  return { mine, cand, strata, rentDef, rentWk, kl, grv, w, def, rates, water, levy, ins, bld, maintPct, maint, landVal, ltax, year,
           month: ln.monthly + year / 12 };
}
// 买 / 租对比（第一年，每月）
function compareFor(ln, own) {
  const o = state.loan;
  const opp = o.opp != null ? o.opp : defaultOpp(), stay = o.stay || 10;
  const oneOff = ln.duty + (o.other || 0);
  const parts = { int: ln.int1 / 12, hold: own.year / 12, opp: ln.cash * opp / 100 / 12, oneOff: oneOff / stay / 12 };
  const buyGone = parts.int + parts.hold + parts.opp + parts.oneOff;
  const rentM = own.rentWk > 0 ? own.rentWk * 52 / 12 : null;
  // 西澳租客一般付用水费：与买房侧实际计入的水费保持同口径（用户把水费改低或改 0 时不单边加到租房）
  const useM = state.region === "WA" ? Math.min(own.water, own.w.use) / 12 : 0;
  const rentGone = rentM != null ? rentM + useM : null;
  return { opp, stay, oneOff, parts, buyGone, rentM, useM, rentGone, buyCash: own.month, rentCash: rentGone, prin: ln.prin1 / 12,
           diff: rentGone != null ? buyGone - rentGone : null };
}
// 候选卡片那一行后面加「持有每月约 …」
function ownLine(ln, c) {
  if (!ln || c.type === "land") return "";
  const own = ownFor(ln, c);
  return T(` · 连同持有费用每月约 <b>${money(own.month)}</b>`, ` · with ongoing costs about <b>${money(own.month)}</b> a month`);
}
const OWN_MONEY = [["ownGrv", "grv"], ["ownRates", "rates"], ["ownWater", "water"], ["ownLevy", "levy"], ["ownIns", "ins"], ["cmpRent", "rentWk"]];
const OWN_NUM = [["ownKl", "kl", 0, 5000], ["ownMaint", "maint", 0, 10], ["ownBld", "bld", 0, 100], ["cmpOpp", "opp", 0, 20], ["cmpYears", "stay", 1, 50]];
let OWN_SHOWN = {};   // 输入框里显示的默认值（用户改回默认值时当作没改）
function renderOwn(ln) {
  const box = $("ownBox"), o = state.loan;
  box.hidden = !!o.land;   // 空地：没有房子可住，不算持有成本、不和租房比（说明在上面的注释里）
  if (o.land) return;
  setSeg($("ownStrataSeg"), o.strata ? "1" : "0");
  $("ownLevyRow").hidden = !o.strata;
  if (!ln) {
    OWN_SHOWN = {};
    for (const [id] of [...OWN_MONEY, ...OWN_NUM]) if ($(id) && document.activeElement !== $(id)) $(id).value = "";
    for (const id of ["ownStrataHint", "cmpRentHint", "ownGrvHint", "ownRatesHint", "ownWaterHint", "ownLevyHint", "ownInsHint", "ownMaintHint", "cmpOppHint"]) {
      if ($(id)) $(id).textContent = "";
    }
    for (const id of ["ownTiles", "ownLine", "ownNotes", "cmpTiles", "cmpNotes"]) $(id).innerHTML = "";
    $("ownTiles").innerHTML = `<div class="empty">${T("填上房价以后，这里会算持有成本和买 / 租对比。", "Enter a price to see the ongoing costs and the buy-vs-rent comparison.")}</div>`;
    return;
  }
  const wa = state.region === "WA", own = ownFor(ln), cmp = compareFor(ln, own), d = own.def;
  const cand = own.cand;
  setSeg($("ownStrataSeg"), own.strata ? "1" : "0");
  const cs = cand ? candStrata(cand) : null;
  $("ownStrataHint").textContent = cand ? (cs != null && cs === own.strata ? T(`按候选 #${cand.no} 的检查结果`, `from the check on shortlisted #${cand.no}`) : T(`候选 #${cand.no}`, `shortlisted #${cand.no}`)) : "";
  $("ownLevyRow").hidden = !own.strata;
  // 输入框：显示你填的数字或默认值；提示写默认值怎么来的
  OWN_SHOWN = { grv: d.grv, rates: d.rates, water: d.water, levy: d.levy, ins: d.ins, rentWk: d.rentWk,
                kl: own.strata ? 150 : 250, maint: own.strata ? 0.5 : 1, bld: own.strata ? 70 : 40, opp: defaultOpp(), stay: 10 };
  const showVal = { grv: own.grv, rates: own.rates, water: own.water, levy: own.levy, ins: own.ins, rentWk: own.rentWk,
                    kl: own.kl, maint: own.maintPct, bld: own.bld, opp: cmp.opp, stay: cmp.stay };
  for (const [id, k] of OWN_MONEY) if (document.activeElement !== $(id)) $(id).value = showVal[k] != null ? Math.round(showVal[k]).toLocaleString("en-US") : "";
  for (const [id, k] of OWN_NUM) if (document.activeElement !== $(id)) $(id).value = showVal[k] != null ? +(+showVal[k]).toFixed(2) : "";
  const mineSet = k => o[k] != null;
  const yours = k => T(`（你填的；清空恢复默认${OWN_SHOWN[k] != null ? " " + money(OWN_SHOWN[k]) : ""}）`, ` (yours; clear it to go back to the default${OWN_SHOWN[k] != null ? " of " + money(OWN_SHOWN[k]) : ""})`);
  const rd = own.rentDef;
  const rentHow = !rd ? T("（填上类似房子的周租才能比较）", " (enter the rent of a similar home to compare)")
    : rd.how === "sub" ? T(`（默认：${titleCase(rd.name)} 近一年新租约的周租中位数${rd.r && rd.r.n >= RENT_FEW ? `，中间一半 ${midHalf(rd.r.q)}` : "，笔数少"}；不分房型，独立屋一般更贵）`,
                           ` (default: the median weekly rent of new leases in ${titleCase(rd.name)} in the past year${rd.r && rd.r.n >= RENT_FEW ? `, middle half ${midHalf(rd.r.q)}` : ", few leases"}; all types together, houses usually cost more)`)
    : state.region === "WA" ? T("（默认：大珀斯近一年新租约的周租中位数；不分房型）", " (default: Greater Perth's median weekly rent of new leases in the past year; all types together)")
    : T(`（默认：${rd.area || rd.name} ${GEP.fmt.quarter(rd.q)}新租约中位数，${rd.kind === "house3" ? "三房独立屋" : rd.kind === "unit2" ? "两房公寓 / 单元" : "全部房型"}；整个城市一个数）`,
        ` (default: ${rd.area || rd.name} median for new leases in ${GEP.fmt.quarter(rd.q)}, ${rd.kind === "house3" ? "3-bedroom houses" : rd.kind === "unit2" ? "2-bedroom units" : "all types"}; one figure for the whole city)`);
  $("cmpRentHint").textContent = mineSet("rentWk") ? yours("rentWk") : rentHow;
  if (wa) $("ownGrvHint").textContent = mineSet("grv") ? yours("grv")
    : own.grv ? T(`（默认按周租估：${money(own.rentWk > 0 ? own.rentWk : (own.rentDef && own.rentDef.wk))} × 52 × ${grvBack().toFixed(2)}，退回 2024 年估值时的租金水平。实际数字在这间房的 council rates 通知书上）`,
                  ` (default from the rent: ${money(own.rentWk > 0 ? own.rentWk : (own.rentDef && own.rentDef.wk))} × 52 × ${grvBack().toFixed(2)}, back to rent levels at the 2024 valuation. The real figure is on the property's council rates notice)`)
    : T("（填上 GRV 或下面的租金）", " (enter the GRV or the rent below)");
  $("ownRatesHint").textContent = mineSet("rates") ? yours("rates")
    : wa ? (own.grv > 0 ? T(`（默认：GRV × 4.8 分，最低 $1,200，约 ${money(own.w.council)}；加消防救援费 ESL ${money(own.w.esl)}。各市政府不一样）`,
                         ` (default: GRV × 4.8 cents, minimum $1,200, about ${money(own.w.council)}; plus the Emergency Services Levy ${money(own.w.esl)}. Each council is different)`) : "")
    : T("（默认：粗略估计，各市政府差别很大；房源或卖方资料上一般有实际数字）", " (default: a rough estimate, councils differ a lot; the listing or the seller's documents usually show the real figure)");
  $("ownWaterHint").textContent = mineSet("water") ? yours("water")
    : wa ? (own.grv != null ? T(`（默认：Water Corporation 2026-27：供水 $305${own.grv > 0 ? ` + 排污 ${money(own.w.sewer)} + 排水 ${money(own.w.drain)}` : ""} + 用水 ${money(own.w.use)}）`,
                         ` (default: Water Corporation 2026-27: water service $305${own.grv > 0 ? ` + sewerage ${money(own.w.sewer)} + drainage ${money(own.w.drain)}` : ""} + water use ${money(own.w.use)})`) : "")
    : T("（默认：粗略估计，供水、排污和用水合计）", " (default: a rough estimate of supply, sewerage and water use together)");
  $("ownLevyHint").textContent = mineSet("levy") ? yours("levy")
    : cand && cand.strataFee != null && cand.strataFee >= 0 ? T(`（默认：候选 #${cand.no} 填的每季度 ${money(cand.strataFee)} × 4）`, ` (default: ${money(cand.strataFee)} a quarter × 4, from shortlisted #${cand.no})`)
    : T("（默认：粗略估计。小型 villa、联排常常少很多，有电梯、泳池的公寓可能多很多；以卖方给的 strata 资料为准）", " (default: a rough estimate. Small villa and townhouse complexes are often much less, apartments with lifts and pools can be much more; the seller's strata documents have the real figure)");
  $("ownInsHint").textContent = mineSet("ins") ? yours("ins")
    : own.strata ? T("（楼的保险由 strata 买，在 strata 费里；家具财物保险租房也要买，不算）", " (the building is insured by the strata company and paid from the levies; contents insurance is needed when renting too, so it's left out)")
    : T("（默认：粗略估计，只算房屋（建筑）保险；请拿报价）", " (default: a rough estimate of building insurance only; get a quote)");
  $("ownMaintHint").textContent = T(`= 每年约 ${money(own.maint)}`, `= about ${money(own.maint)} a year`) + (o.maint == null && o.bld == null
    ? T(own.strata ? "（默认 0.5%、70%：公共部分由 strata 费里的维修基金负担）" : "（默认 1%、40%：常用的估算方法）", own.strata ? " (default 0.5% and 70%: common property is paid from the strata fund)" : " (default 1% and 40%: a common rule of thumb)") : "");
  $("cmpOppHint").textContent = o.opp != null ? T("（你填的）", " (yours)")
    : RATES && RATES.cash_rate ? T(`（默认：澳洲储备银行现金利率 ${RATES.cash_rate.value}%，${GEP.fmt.day(RATES.cash_rate.date)}；可以改成你的定期存款利率）`, ` (default: the RBA cash rate of ${RATES.cash_rate.value}% on ${GEP.fmt.day(RATES.cash_rate.date)}; change it to your term deposit rate)`) : "";

  const tile = (label, value, note) => `<div class="tile"><div class="label">${label}</div><div class="value">${value}</div><div class="note">${note}</div></div>`;
  $("ownTiles").innerHTML =
    tile(T("每月实际持有成本", "Monthly cost of owning"), money(own.month), T(`还款 ${money(ln.monthly)} + 其他费用 ${money(own.year / 12)}`, `repayment ${money(ln.monthly)} + other costs ${money(own.year / 12)}`)) +
    tile(T("其中利息（花掉的）", "of which interest (gone)"), money(ln.int1 / 12), T("第一年每月平均；以后越来越少", "first-year monthly average; falls over time")) +
    tile(T("其中本金（变成你的房产）", "of which principal (your equity)"), money(ln.prin1 / 12), T("第一年每月平均；以后越来越多", "first-year monthly average; grows over time")) +
    tile(T("其中其他费用（花掉的）", "of which other costs (gone)"), money(own.year / 12), T(`每年 ${money(own.year)}`, `${money(own.year)} a year`));
  const items = [[T("市政费", "council rates"), own.rates], [T("水费", "water"), own.water], [T("strata 费", "strata levies"), own.levy], [T("房屋保险", "building insurance"), own.ins],
                 [T("维修", "maintenance"), own.maint], ["land tax", own.ltax]].filter(([, v]) => v > 0);
  $("ownLine").innerHTML = items.length
    ? T("每年：", "A year: ") + items.map(([k, v]) => `${k} <b>${money(v)}</b>`).join(" · ") +
      T(`（每月 ${items.map(([, v]) => money(v / 12)).join(" + ")}）`, ` (a month: ${items.map(([, v]) => money(v / 12)).join(" + ")})`)
    : T("每年：<b>$0</b>（每月 $0）", "A year: <b>$0</b> ($0 a month)");

  const wc = `<a href="https://www.watercorporation.com.au/help-and-advice/bill-and-account/rates-and-charges/understanding-your-service-charges" target="_blank" rel="noopener">Water Corporation</a>`;
  const esl = `<a href="https://www.dfes.wa.gov.au/emergency-services-levy" target="_blank" rel="noopener">DFES</a>`;
  const lt = `<a href="https://www.wa.gov.au/organisation/department-of-finance/land-tax-assessment" target="_blank" rel="noopener">RevenueWA</a>`;
  const notes = [];
  if (wa) notes.push(
    T("GRV（Gross Rental Value）是西澳政府 Landgate 估的这间房一年能租多少钱。珀斯每三年重估一次，现在用的是按 2024 年租金水平估的、2026 年 7 月 1 日起用。市政费、消防救援费（ESL）、排污费、排水费都按它算；实际数字在这间房的 council rates 通知书上，可以向卖方或中介要。",
      "GRV (gross rental value) is Landgate's estimate of a year's rent for the property. Perth is revalued every three years; the current values reflect 2024 rents and apply from 1 July 2026. Council rates, the Emergency Services Levy (ESL), sewerage and drainage are all worked out from it; the real figure is on the property's council rates notice, which the seller or agent can give you."),
    T(`市政费 = GRV × 市政府定的税率，不低于最低收费。各市政府差别很大，2026-27 年住宅每元 GRV：Stirling 4.17 分（最低 $1,039）、Joondalup 4.35 分（$995）、Canning 4.10 分（$1,188）、Wanneroo 5.14 分（$1,206）、Melville 5.66 分（$1,565）、Rockingham 6.22 分（$1,525），默认取 4.8 分、最低 $1,200。另加 ESL：GRV × 1.1033%，最低 $113、最高 $560（${esl} 2026-27）。有的市政府另收垃圾费。`,
      `Council rates = GRV × the council's rate in the dollar, with a minimum. Councils differ a lot; 2026-27 residential rates per dollar of GRV: Stirling 4.17 cents (minimum $1,039), Joondalup 4.35 ($995), Canning 4.10 ($1,188), Wanneroo 5.14 ($1,206), Melville 5.66 ($1,565), Rockingham 6.22 ($1,525). The default is 4.8 cents with a $1,200 minimum. Plus the ESL: GRV × 1.1033%, minimum $113, maximum $560 (${esl} 2026-27). Some councils charge for rubbish separately.`),
    T(`水费按 ${wc} 2026-27 年的价格：供水 $305.05；排污按 GRV，前 $30,000 每元 3.059 分、超过部分 3.946 分（最低 $506.73、最高 $1,383.42）；排水 0.444 分（最低 $142.86）；用水每年前 150 kL 每 kL $2.108、151–500 kL $2.809、超过 500 kL $5.256。珀斯每户一年一般用两三百 kL（默认独立屋 250、strata 150），有大花园、泳池的多很多。共用水表的 strata 由 strata 分摊用水费。`,
      `Water uses ${wc} 2026-27 prices: water service $305.05; sewerage from the GRV, 3.059 cents per dollar on the first $30,000 and 3.946 cents above (minimum $506.73, maximum $1,383.42); drainage 0.444 cents (minimum $142.86); water use $2.108 per kL for the first 150 kL a year, $2.809 for 151–500 kL and $5.256 above 500 kL. A Perth household usually uses two to three hundred kL a year (default 250 for a house, 150 for strata), much more with a big garden or a pool. With a shared meter, the strata company splits the water use bill.`));
  else notes.push(T("这个州的市政费、水费、保险只是粗略估计（没有找到统一的公开平均数），各市政府、水务公司差别很大；房源、卖方资料或上一张账单上有实际数字。",
    "In this state the council rates, water and insurance are only rough estimates (there's no single public average); councils and water utilities differ a lot. The listing, the seller's documents or the last bill have the real figures."));
  notes.push(
    T("Strata 费（levies）包括公共部分的保险、清洁、花园、电梯和维修基金等，由 strata 定、每年可能变。买之前看卖方提供的 strata 资料：每年的 levy、预算、维修基金有多少、会议记录里有没有大修计划（可能要另外摊钱）。",
      "Strata levies pay for insuring and running the common property (cleaning, gardens, lifts) and the reserve fund; the strata company sets them and they can change every year. Before buying, read the seller's strata documents: the levies, the budget, how much is in the reserve fund, and whether the minutes mention big repairs (which can mean a special levy)."),
    T("房屋保险只算建筑：家具财物保险租房也要买，两边一样，不算。保险费按地区、房子大小、建筑材料差很多，请拿报价。",
      "Insurance here is the building only: contents insurance is needed when renting too, so it's left out. Premiums vary a lot with the area, size and construction; get a quote."),
    T("维修按常用的估算：每年约为房子本身（不含土地）价值的 1%。珀斯、悉尼这些城市独立屋的价值大部分在土地，所以默认房子本身占房价 40%；strata 默认 70%、每年 0.5%（公共部分的维修在 strata 费里）。新房少一些，老房子、有泳池的多一些；有的年份几乎不花钱，有的年份要换屋顶、热水器、空调。",
      "Maintenance uses a common rule of thumb: about 1% of the building's value (without the land) each year. Most of a house's value in cities like Perth and Sydney is the land, so the default building share is 40%; for strata it's 70% at 0.5% a year (common property repairs come out of the levies). New homes need less, older homes and pools more; some years cost almost nothing, others need a new roof, hot water system or air conditioner."));
  if (wa && !o.ppr) notes.push(T(`不自住（投资或空着）要交 land tax：约 ${money(own.ltax)} / 年，按土地价值约 ${money(own.landVal)}（房价 × ${100 - own.bld}%，Landgate 的估值可能不一样）和 ${lt} 的税率表算，含都会区 MRIT（超过 $30 万的部分 0.14%）。你名下所有土地合起来算，自住的房子免。`,
    `Not living in it (an investment or left empty) means land tax: about ${money(own.ltax)} a year, from a land value of about ${money(own.landVal)} (price × ${100 - own.bld}%; Landgate's valuation may differ) and the ${lt} scale, including the metropolitan region improvement tax (0.14% above $300k). All the land in your name is added together; the home you live in is exempt.`));
  else if (!o.ppr) notes.push(T("不自住通常要交 land tax：这个州的税率尚未计入（各州另对海外/缺席业主加收土地税附加）。", "Not living in it usually attracts state land tax (not calculated for this state yet; extra foreign/absentee surcharges may apply)."));
  $("ownNotes").innerHTML = notes.map(n => `<li>${n}</li>`).join("");

  // 买 / 租对比
  if (cmp.rentGone == null) {
    $("cmpTiles").innerHTML = `<div class="empty">${T("填上类似房子的每周租金，这里会和买房比。", "Enter the weekly rent of a similar home to compare it with buying.")}</div>`;
    $("cmpNotes").innerHTML = "";
    return;
  }
  const p = cmp.parts, gap = Math.abs(cmp.diff), be = cmp.diff * 12 / ln.price * 100;
  const cashGap = cmp.buyCash - cmp.rentCash;
  $("cmpTiles").innerHTML =
    tile(T("买房：每月花掉的", "Buying: gone each month"), money(cmp.buyGone),
      T(`利息 ${money(p.int)} + 持有费用 ${money(p.hold)} + 首付等少收的存款利息 ${money(p.opp)} + 印花税等分摊 ${money(p.oneOff)}`,
        `interest ${money(p.int)} + ongoing costs ${money(p.hold)} + lost interest on your deposit and costs ${money(p.opp)} + stamp duty etc. spread out ${money(p.oneOff)}`)) +
    tile(T("租房：每月花掉的", "Renting: gone each month"), money(cmp.rentGone),
      cmp.useM ? T(`房租 ${money(cmp.rentM)}（每周 × 52 ÷ 12）+ 用水费 ${money(cmp.useM)}`, `rent ${money(cmp.rentM)} (weekly × 52 ÷ 12) + water use ${money(cmp.useM)}`) : T("每周 × 52 ÷ 12", "weekly × 52 ÷ 12")) +
    tile(cmp.diff >= 0 ? T("买房每月多花", "Buying costs more by") : T("买房每月少花", "Buying costs less by"), money(gap),
      cmp.diff >= 0 ? T(`房价每年要涨约 ${be.toFixed(1)}% 才打平`, `the price would need to rise about ${be.toFixed(1)}% a year to break even`)
                    : T(`房价不涨也是；每年跌超过约 ${(-be).toFixed(1)}% 才比租房贵`, `even with no price growth; only a fall of more than about ${(-be).toFixed(1)}% a year would make it dearer`)) +
    tile(cashGap >= 0 ? T("买房每月多拿出的现金", "Extra cash out each month when buying") : T("买房每月少拿出的现金", "Less cash out each month when buying"), money(Math.abs(cashGap)),
      T(`买房 ${money(cmp.buyCash)}、租房 ${money(cmp.rentCash)}；买房的里面 ${money(cmp.prin)} 是还本金，变成你的房产`, `buying ${money(cmp.buyCash)}, renting ${money(cmp.rentCash)}; ${money(cmp.prin)} of the buying cash is principal, which becomes your equity`));
  const cn = [
    T(`「花掉的」= 拿不回来的钱：贷款利息、上面的持有费用、首付和印花税这些钱（${money(ln.cash)}）放银行本来能收的利息（按存款利率 ${cmp.opp}%；利息要交税，实际少一些）、印花税和其他一次性费用（${money(cmp.oneOff)}）按住 ${cmp.stay} 年平均分摊。还的本金不算花掉：它变成你在房子里的份额（前提是房价不跌）。`,
      `"Gone" = money you don't get back: loan interest, the ongoing costs above, the interest the deposit and buying costs (${money(ln.cash)}) could have earned in the bank (at ${cmp.opp}%; that interest is taxed, so it would be a bit less) and the stamp duty and other one-off costs (${money(cmp.oneOff)}) spread over ${cmp.stay} years. Principal repayments aren't gone: they become your share of the home (as long as the price doesn't fall).`),
    T(`没有算房价涨跌：房价每涨 1%，你的房产多 ${money(ln.price / 100)}（平均每月约 ${money(ln.price / 1200)}），跌也一样。「打平」就是按这个算的：差额 × 12 ÷ 房价。`,
      `Price changes aren't included: each 1% rise adds ${money(ln.price / 100)} to your home's value (about ${money(ln.price / 1200)} a month), and a fall takes it away. "Break even" is the gap × 12 ÷ the price.`),
    T(`只算第一年：以后利息越来越少、本金越来越多；租金一般会涨（西澳同一处房子 12 个月最多加一次），浮动利率也可能变。利率每高 1%，第一年每月利息约多 ${money(ln.loan / 1200)}。`,
      `This is the first year only: interest falls and principal grows over time; rents usually rise (in WA at most once every 12 months for the same home) and variable rates can change. Each 1% higher rate adds about ${money(ln.loan / 1200)} a month of interest in the first year.`),
    T(`没有算：将来卖房的中介费和广告费（一般是房价的 2–3%，约 ${money(ln.price * 0.02)}–${money(ln.price * 0.03)}）、搬家、LMI、首次置业补助、税（自住房卖出一般不交资本利得税；投资房另按税制计算——<b>2026 年 5 月联邦预算已立法、2027 年 7 月 1 日生效</b>：2026-05-12 晚 7:30 AEST 后购入的二手投资房负扣税将隔离至租金/房租资本利得，50% CGT 折扣改为 CPI 成本指数化并设 30% 最低税率，此前持有房产及新建住宅有豁免/过渡）。租房省下的现金存起来或投资也会有收益，这里也没算。`,
      `Not included: agent and marketing costs when you sell (usually 2–3%, about ${money(ln.price * 0.02)}–${money(ln.price * 0.03)}), moving, LMI, first-home grants and tax (your main home is usually CGT-exempt; for investment property, note the <b>enacted May 2026 Budget reforms effective 1 July 2027</b>: negative gearing for established homes bought after 7:30pm AEST 12 May 2026 is quarantined to rental income/gains, and the 50% CGT discount is replaced by CPI indexation with a 30% minimum tax rate, with grandfathering/new-build carve-outs). Savings invested by a renter are not included either.`)
  ];
  if (!o.ppr && (wa || state.region === "VIC" || state.region === "QLD")) cn.push(T("你没勾「自住」：这里还是按自己住来比较。投资房有租金收入、可以抵税，要另外算。", "\"Will live in it\" isn't ticked: this still compares as if you lived there. An investment property earns rent and has tax deductions, which need a separate calculation."));
  if (cmp.useM) cn.push(T("西澳的租约一般让租客付用水费（供水、排污这些固定费用由房东付），所以租房这边也加了同样的用水费。", "WA leases usually have the tenant pay for water use (the landlord pays the fixed service charges), so the same water use is added to the renting side."));
  $("cmpNotes").innerHTML = cn.map(n => `<li>${n}</li>`).join("");
}
function wireOwn() {
  const changed = () => { saveState(); renderLoan(); renderCandidates(); };
  onSeg($("ownStrataSeg"), v => { state.loan.strata = v === "1"; changed(); });
  const same = (a, b) => b != null && Math.abs(a - b) < (Math.abs(b) >= 100 ? 1 : 0.005);   // 改回默认值 = 没改
  for (const [id, k] of OWN_MONEY) $(id).addEventListener("change", e => {
    const v = k === "rentWk" ? parseRent(e.target.value) : parseMoney(e.target.value);
    state.loan[k] = v == null || v < 0 || same(v, OWN_SHOWN[k]) ? null : v;
    changed();
  });
  for (const [id, k, lo, hi] of OWN_NUM) $(id).addEventListener("change", e => {
    const v = numOrNull(e.target.value);
    state.loan[k] = v == null || same(v, OWN_SHOWN[k]) ? null : clamp(v, lo, hi);
    changed();
  });
  for (const [id] of [...OWN_MONEY, ...OWN_NUM]) {
    $(id).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
    $(id).addEventListener("blur", () => renderLoan());
  }
}

// ============================================================
//  ④ 租房成本（2026-12-07 加入，租房时代替「贷款和买房成本」；设置存在 state.rentCost，各州共用）
//  西澳的规定（Consumer Protection WA，2026-12-07 查过）：押金最多 4 周租金（周租 $1,200 以下；以上没有上限），
//  预付租金最多 2 周，宠物押金最多 $350；同一处房子 12 个月内最多加一次租（2024-07-29 起），要提前 60 天书面通知；
//  禁止抬价竞租（rent bidding，2024-05-16 起）。其他州的规定还没加，只算每月、每年的房租
// ============================================================
const WA_RENT = { bondWeeks: 4, bondCap: 1200, advanceWeeks: 2, petBond: 350 };
function rentCostFor(weekly, o = state.rentCost) {
  if (!(weekly > 0)) return null;
  const wa = state.region === "WA", pet = wa && o.pet ? WA_RENT.petBond : 0;
  const bond = wa ? weekly * WA_RENT.bondWeeks : null, adv = wa ? weekly * WA_RENT.advanceWeeks : null;
  return { weekly, month: weekly * 52 / 12, fortnight: weekly * 2, year: weekly * 52, bond, adv, pet, upfront: wa ? bond + adv + pet : null,
           pct: o.income > 0 ? Math.round(weekly * 52 / o.income * 100) : null };
}
// 候选房源卡片上的一行：每月约 $2,817 · 押金 $2,600 · 入住前约 $3,900 · 占收入 28%
function rentLine(c) {
  const rc = rentCostFor(c.price); if (!rc) return "";
  return `<div class="loanline">${T(`每月约 <b>${money(rc.month)}</b>${rc.bond ? ` · 押金 <b>${money(rc.bond)}</b> · 入住前约 <b>${money(rc.upfront)}</b>` : ""}${rc.pct != null ? ` · 占收入 <b>${rc.pct}%</b>` : ""}`,
      `About <b>${money(rc.month)}</b> a month${rc.bond ? ` · bond <b>${money(rc.bond)}</b> · about <b>${money(rc.upfront)}</b> before moving in` : ""}${rc.pct != null ? ` · <b>${rc.pct}%</b> of income` : ""}`)}
      <button class="btn small" type="button" data-act="loan">${T("详细计算 ↓", "Full calculation ↓")}</button></div>`;
}
function renderRentCost() {
  if (!isRent()) return;   // 买房时这一块藏起来（换到租房时会重画）
  const o = state.rentCost, k = state.criteria, wa = state.region === "WA", weekly = o.rent || k.maxPrice || 0;
  if (document.activeElement !== $("rcRent")) $("rcRent").value = o.rent ? String(o.rent) : "";
  $("rcRent").placeholder = k.maxPrice ? T("默认用 ① 的最高租金 ", "default: your maximum rent ") + money(k.maxPrice) : T("例如 650", "e.g. 650");
  $("rcRentHint").textContent = weekly ? T(`= 每周 ${money(weekly)}`, `= ${money(weekly)} a week`) : "";
  if (document.activeElement !== $("rcIncome")) $("rcIncome").value = o.income ? o.income.toLocaleString("en-US") : "";
  $("rcPet").checked = !!o.pet;
  const rc = rentCostFor(weekly);
  if (!rc) {
    $("rcTiles").innerHTML = `<div class="empty">${T("填上每周租金，或在候选房源里点「详细计算」。", "Enter the weekly rent, or click \"Full calculation\" on a shortlisted home.")}</div>`;
    $("rcNotes").innerHTML = "";
    return;
  }
  const tile = (label, value, note) => `<div class="tile"><div class="label">${label}</div><div class="value">${value}</div><div class="note">${note}</div></div>`;
  let html = tile(T("每月房租", "Rent a month"), money(rc.month), T(`每周 × 52 ÷ 12；每两周 ${money(rc.fortnight)}，每年 ${money(rc.year)}`, `weekly × 52 ÷ 12; ${money(rc.fortnight)} a fortnight, ${money(rc.year)} a year`));
  if (wa) {
    html += tile(T("押金（bond）", "Bond"), money(rc.bond), weekly <= WA_RENT.bondCap ? T("最多 4 周租金", "4 weeks' rent at most") : T("周租超过 $1,200 时没有上限，这里按 4 周算", "No cap when rent is over $1,200 a week; 4 weeks shown"));
    html += tile(T("预付租金", "Rent in advance"), money(rc.adv), T("最多 2 周", "2 weeks at most"));
    if (o.pet) html += tile(T("宠物押金", "Pet bond"), money(rc.pet), T("最多 $350", "$350 at most"));
    html += tile(T("入住前要准备", "Needed before moving in"), money(rc.upfront), T(`押金 + 2 周预付租金${o.pet ? " + 宠物押金" : ""}`, `bond + 2 weeks' rent in advance${o.pet ? " + pet bond" : ""}`));
  }
  if (rc.pct != null) html += tile(T("租金占收入", "Rent ÷ income"), rc.pct + "%",
    rc.pct >= 30 ? T("30% 以上：一般认为有租房压力（rental stress）", "30% or more is usually called rental stress") : T("30% 以下", "under 30%"));
  $("rcTiles").innerHTML = html;
  const cp = `<a href="https://www.consumerprotection.wa.gov.au/rental-bonds" target="_blank" rel="noopener">Consumer Protection WA</a>`;
  const notes = wa ? [
    T("押金交给政府的 Bond Administrator 保管，不是给房东或中介；退租时按入住和退租的检查报告退还。入住时仔细核对入住检查报告（property condition report），有出入的写上去、拍照留底。",
      "The bond is held by the government's Bond Administrator, not the landlord or agent, and is refunded at the end based on the move-in and move-out condition reports. Check the property condition report carefully when you move in, note anything that's wrong and take photos."),
    T("加租：同一处房子 12 个月内最多加一次（2024 年 7 月 29 日起），而且要提前 60 天书面通知。", "Rent increases: at most once every 12 months (from 29 July 2024), with 60 days' written notice."),
    T("房东和中介不能叫你出比广告价更高的租金来抢房（rent bidding，2024 年 5 月 16 日起禁止）。", "Landlords and agents can't ask or encourage you to offer more than the advertised rent (rent bidding, banned from 16 May 2024)."),
    T(`以上按西澳政府 ${cp} 的规定估算，以官方为准。`, `Worked out with the rules of ${cp}; the official rules have the final say.`)
  ] : [
    T("押金、预付租金的上限各州规定不同，这里只算了西澳的；其他州请看州政府的租房网站。", "Bond and rent-in-advance limits differ by state and only WA's are included so far; for other states, check the state government's renting website.")
  ];
  notes.push(T("租金占家庭税前收入 30% 是常用的参考线：超过这个比例，一般认为有租房压力。", "30% of gross household income is the usual guide: above that is generally called rental stress."));
  $("rcNotes").innerHTML = notes.map(n => `<li>${n}</li>`).join("");
}
function wireRentCost() {
  const changed = () => { saveState(); renderRentCost(); renderCandidates(); };
  $("rcRent").addEventListener("change", e => { const v = parseRent(e.target.value); state.rentCost.rent = v > 0 ? v : 0; changed(); });
  $("rcIncome").addEventListener("change", e => { const v = parseMoney(e.target.value); state.rentCost.income = v > 0 ? v : 0; changed(); });
  $("rcPet").addEventListener("change", e => { state.rentCost.pet = e.target.checked; changed(); });
  for (const id of ["rcRent", "rcIncome"]) $(id).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
}

// ============================================================
//  ⑤ 面积换算和每平米价格（数字只记在这台设备的浏览器里：state.ui.area）
// ============================================================
const AREA_FIELDS = [["land", "arLand", "arLandU"], ["floor", "arFloor", "arFloorU"], ["inner", "arInt", "arIntU"]];
const unitShown = u => GEP.en ? u.en : u.zh;   // 英文版不列坪、亩
const num = (v, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d });
const calcM2 = k => { const a = state.ui.area; return a[k] != null ? a[k] * areaUnit(a[k + "U"]).m2 : null; };
function renderAreaCalc() {
  const a = state.ui.area;
  const from = state.candidates.some(c => c.id === a.from) ? a.from : "";
  $("arFrom").innerHTML = `<option value="">${T("—（自己填）", "— (enter your own)")}</option>` +
    state.candidates.map(c => `<option value="${esc(c.id)}">${c.no}. ${esc(c.address)}</option>`).join("");
  $("arFrom").value = from;
  for (const [k, inp, sel] of AREA_FIELDS) {
    if (!unitShown(areaUnit(a[k + "U"])) && a[k] != null) { a[k] = Math.round(calcM2(k) * 10) / 10; a[k + "U"] = "m2"; }   // 中文版选了坪 / 亩、切到英文：换成平方米
    if (!$(sel).options.length) $(sel).innerHTML = AREA_UNITS.filter(unitShown).map(u => `<option value="${u.id}">${unitShown(u)}</option>`).join("");
    $(sel).value = areaUnit(a[k + "U"]).id;
    if (document.activeElement !== $(inp)) $(inp).value = a[k] != null ? num(a[k], 2) : "";
  }
  if (document.activeElement !== $("arPrice")) $("arPrice").value = a.price ? a.price.toLocaleString("en-US") : "";
  $("arPriceHint").textContent = a.price ? "= " + money(a.price) + (GEP.en ? "" : "（" + wan(a.price) + "）") : "";

  // 租房时价格那一行藏起来、不算每平米价格（每周租金除以面积没什么用），只换算面积
  const price = isRent() ? null : a.price, land = calcM2("land"), floor = calcM2("floor"), inner = calcM2("inner");
  if (!land && !floor && !inner) {
    $("arTiles").innerHTML = `<div class="empty">${isRent() ? T("填上房源写的面积，这里会换算单位。也可以从上面选一个候选房源带入。", "Enter the areas from a listing to convert the units. You can also pick a shortlisted home above.")
      : T("填上房源写的面积（和价格），这里会换算单位、算每平米价格。也可以从上面选一个候选房源带入。", "Enter the areas from a listing (and the price) to convert units and see the price per m². You can also pick a shortlisted home above.")}</div>`;
    $("arNotes").innerHTML = "";
    return;
  }
  const tile = (label, value, note) => `<div class="tile"><div class="label">${label}</div><div class="value">${value}</div><div class="note">${note}</div></div>`;
  // 换算：中文写坪、平方英尺（土地加亩，房子加 squares）；英文写平方英尺（土地加英亩，房子加 squares）
  const conv = (v, isLand) => "= " + (GEP.en
    ? [`${num(v / 0.09290304, 0)} sq ft`, isLand ? `${num(v / 4046.8564224, 2)} acres` : `${num(v / 9.290304)} squares`]
    : [`${num(v / (400 / 121))} 坪`, `${num(v / 0.09290304, 0)} 平方英尺`, isLand ? `${num(v / (10000 / 15), 2)} 亩` : `${num(v / 9.290304)} squares`]).join(" · ");
  const m2s = v => v < 10 ? num(v, 2) : m2(v);   // 很小的面积（例如填了 1 平方英尺）不要四舍五入成 0
  const perTile = (name, v, isLand) => tile(`${name} ${m2s(v)} m²`, price ? money(price / v) + T(" / 平米", " / m²") : m2s(v) + " m²",
    conv(v, isLand) + (price ? T(`；每坪 ${money(price / v * 400 / 121)}`, `; ${money(price / v * 0.09290304)} / sq ft`) : ""));
  let html = "";
  if (land) html += perTile(T("土地", "Land"), land, true);
  if (floor) html += perTile(T("建筑总面积", "Total floor area"), floor, false);
  if (inner) html += perTile(T("室内", "Internal"), inner, false);
  if (floor && inner) html += tile(T("室内 ÷ 建筑总面积", "Internal ÷ total floor area"), Math.round(inner / floor * 100) + "%",
    inner > floor ? T("室内比总面积还大：可能填反了，或者单位选错了", "Internal is larger than the total: the figures may be swapped or the unit is wrong")
                  : T(`差 ${m2(floor - inner)} m²：车库、alfresco、门廊等（公寓是阳台、车位等）`, `${m2(floor - inner)} m² difference: garage, alfresco, porch and so on (balcony, car space for apartments)`));
  if (floor && land) html += tile(T("建筑总面积 ÷ 土地", "Total floor area ÷ land"), (floor / land).toFixed(2),
    T("类似容积率（plot ratio，新州叫 FSR）；两层的房子会高一些", "the plot ratio (FSR in NSW); higher for two-storey homes"));
  $("arTiles").innerHTML = html;
  const notes = [];
  if (price) notes.push(T("同一个区、同一种房子比较每平米价格才有意义：独立屋的价钱很大一部分在土地上，公寓主要看室内面积。", "Price per m² only compares well within the same suburb and type of home: much of a house's price is the land, while for apartments the internal area matters most."));
  notes.push(isRent() ? T("只是计算。面积以平面图和租约为准。", "Just arithmetic. The floor plan and the lease are what count.")
    : T("只是计算，不是估价，也不是买房建议。面积以平面图、合同和地契为准。", "Just arithmetic, not a valuation or buying advice. The floor plan, contract and title are what count."));
  $("arNotes").innerHTML = notes.map(n => `<li>${n}</li>`).join("");
}
function wireAreaCalc() {
  const a = () => state.ui.area;
  const changed = () => { saveState(); renderAreaCalc(); };
  $("arPrice").addEventListener("change", e => { a().price = parseMoney(e.target.value); a().from = ""; changed(); });
  for (const [k, inp, sel] of AREA_FIELDS) {
    $(inp).addEventListener("change", e => {
      // 可以只写数字（按旁边选的单位），也可以带单位，例如 30 squares、2,000 sqft、60坪
      const m = e.target.value.trim().toLowerCase().replace(/[,\s]/g, "").match(/^(\d+(?:\.\d+)?)(.*)$/);
      const u = m && (m[2] ? AREA_UNITS.find(x => x.re.test(m[2])) : areaUnit(a()[k + "U"]));
      if (!u) a()[k] = null;
      else if (unitShown(u)) { a()[k] = Number(m[1]); a()[k + "U"] = u.id; }
      else { a()[k] = Math.round(Number(m[1]) * u.m2 * 10) / 10; a()[k + "U"] = "m2"; }
      a().from = ""; changed();
    });
    $(sel).addEventListener("change", e => { a()[k + "U"] = e.target.value; changed(); });   // 只换单位，数字不变（先填数字、再选单位）
  }
  // 候选房源上的「面积怎么看 ↓」：跳过来时顺便打开说明
  document.addEventListener("click", e => { if (e.target.closest('a[href="#areaCard"]')) $("areaExplain").open = true; });
  $("arFrom").addEventListener("change", e => {
    const c = state.candidates.find(x => x.id === e.target.value);
    if (!c) { a().from = ""; return changed(); }
    Object.assign(a(), { from: c.id, land: landFor(c) || null, landU: "m2", floor: c.floor ?? null, floorU: "m2", inner: c.internal ?? null, innerU: "m2" },
      isRent() ? {} : { price: c.price || null });   // 租房的候选：价格是周租，不带入（这里的价格是买房算每平米用的）
    changed();
  });
}

// ============================================================
//  启动
// ============================================================
// 下载一个州的数据（区域名单必须有；其他文件加载不到时，相关功能显示"没有数据"，页面照常用）
async function loadRegionData(code) {
  if (DATA[code]) return DATA[code];
  const reg = REGIONS[code];
  const opt = f => f ? fetch(reg.dir + f, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null) : null;
  const [suburbs, schools, crime, police, policeGeo, catchIndex, overlayIndex, prices] = await Promise.all([
    fetch(reg.dir + reg.files.suburbs, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(T("服务器返回 ", "Server returned ") + r.status); return r.json(); }),
    reg.liveSchools ? loadSchoolsTAS().catch(() => null) : opt(reg.files.schools), opt(reg.files.crime), opt(reg.files.police), opt(reg.files.policeGeo), opt(reg.files.catchIndex), opt(reg.files.overlayIndex), opt(reg.files.prices)
  ]);
  return (DATA[code] = { suburbs, schools, crime, police, policeGeo, catchIndex, overlayIndex, prices });
}
// 换州：整页换成那个州的条件、候选房源、地图图层和数据
async function useRegion(code) {
  state.region = code;
  saveState();
  document.body.dataset.region = code;
  setSeg($("regionSeg"), code);
  $("regionError").textContent = "";
  try {
    const d = await loadRegionData(code);
    if (state.region !== code) return;   // 下载期间又换了州
    SUBURBS = d.suburbs; SCHOOLS = d.schools; CRIME = d.crime; POLICE = d.police; POLICE_GEO = d.policeGeo; CATCH_INDEX = d.catchIndex; OVL_INDEX = d.overlayIndex; PRICES = d.prices;
    // 英文网页：犯罪类别换成英文名（数据文件里是中文）
    if (GEP.en && CRIME && CRIME.categories) for (const k in CRIME.categories) CRIME.categories[k] = CRIME_EN[CRIME.categories[k]] || CRIME.categories[k];
  } catch (e) {
    SUBURBS = []; SCHOOLS = CRIME = POLICE = POLICE_GEO = CATCH_INDEX = OVL_INDEX = PRICES = null;
    $("regionError").textContent = T("这个州的区域名单加载失败：", "Couldn't load this state's suburb list: ") + e.message;
  }
  SUBURB_NAMES = new Set(SUBURBS.map(s => s.n.toUpperCase()));
  showBucket(true);
}
// 换买房 / 租房（2026-12-07 加入）：同一个州，换成另一份条件和候选房源；预算、区域对比、成本那几块跟着换
function useTenure(t) {
  state.tenure = t === "rent" ? "rent" : "buy";
  document.documentElement.dataset.tenure = state.tenure;
  setSeg($("tenureSeg"), state.tenure);
  // 网址里的 #rent / #buy 只管打开时用哪一种：用户自己换过以后去掉，免得刷新又换回去
  if (/^#(rent|buy)$/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  saveState();
  buildPriceSelects();
  showBucket(false);
}
// 把当前州、当前（买房 / 租房）的那一份画出来。overlays：换了州，地图图层要重新建
function showBucket(overlays) {
  renderRegionUI(); renderCriteria(); renderLinks(); renderCompare();
  resetBudgetShown(); renderBudget(); renderScoreHow();
  if (map) map.closePopup();
  if (lotLayer) lotLayer.clearLayers();
  if (overlays) setupOverlays(); else refreshFsLayer();
  renderCandidates(); drawCandidates(); renderLoan(); renderRentCost(); renderAreaCalc();
  fitMap(); drawSuburbs(false);
  // 以前查询失败、还没查，或者是用另一种语言查的候选房源，自动再查一次（以前没有记录语言的都是中文）
  for (const c of state.candidates) {
    ensureSa2(c);
    if (!c.checks || Object.values(c.checks).some(r => r.level === "err") || (c.checkedLang || "zh") !== GEP.lang) recheck(c.id);
    // 以前查过、但那时还没有的检查（例如 2026-12-05 加的「面积」）：只补查这几项
    else if (activeChecks().some(d => !d.live && !c.checks[d.id])) fillMissingChecks(c.id);
    // 其他检查不用重查、只是风水要更新（还没查过风水、在风水页调过朝向或年份）：只重查风水
    else if (FS_READY && fsNeedsRefresh(c)) refreshFengshui(c.id);
  }
}

(async function () {
  loadState();
  // 命理页、风水页链接过来（househunt.html#cand-<id>）：先找到那间房在哪个州、是买房还是租房的清单里
  const jumpId = decodeURIComponent((location.hash.match(/^#cand-(.+)$/) || [])[1] || "");
  let jump = null;
  if (jumpId) for (const code of Object.keys(REGIONS)) for (const t of ["buy", "rent"])
    if (!jump && bucket(code, t).candidates.some(c => c.id === jumpId)) jump = { code, t };
  if (jump) { state.region = jump.code; state.tenure = jump.t; document.documentElement.dataset.tenure = jump.t; }
  if (jump || /^#(rent|buy)$/.test(location.hash)) saveState();   // 从链接打开的买 / 租也记住
  setSeg($("tenureSeg"), state.tenure);
  document.body.dataset.region = state.region;
  const rents = loadRents();   // 西澳各区租金（租房用），不用等它
  const absq = loadAbsQuarterly();   // 首府每季成交中位价（把区域房价推到现在用），不用等它
  RATES = await fetch("data/househunt/rates.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  wireCriteria();
  wireBudget();
  initMap();
  wireCandidates();
  wireLoan();
  wireOwn();
  wireRentCost();
  wireAreaCalc();
  onSeg($("regionSeg"), v => { if (v !== state.region) useRegion(v); });
  onSeg($("tenureSeg"), v => { if (v !== state.tenure) useTenure(v); });
  // 网页里点了 #rent / #buy 的链接（或在网址栏改）：换过去
  window.addEventListener("hashchange", () => { const m = location.hash.match(/^#(rent|buy)$/); if (m && m[1] !== state.tenure) useTenure(m[1]); });
  // 弹出框里的"看详细"链接
  document.addEventListener("click", e => {
    const a = e.target.closest("a[data-jump]"); if (!a) return;
    e.preventDefault(); focusCard(a.dataset.jump);
  });
  await useRegion(state.region);
  if (jump) focusCard(jumpId);
  absq.then(() => { if (ABSQ && !isRent()) { renderBudget(); renderCandidates(); } });   // 季度数字到了：估计现在的中位价、综合分重画
  rents.then(() => { if (isRent()) { renderBudget(); renderCompare(); renderCandidates(); } else { renderLoan(); renderCandidates(); } });   // 区域租金到了：租房的预算、对比、候选重画；买房的持有成本（GRV、类似房子的租金）重算
  loadCityRents().then(() => { if (!isRent() && state.region !== "WA") { renderLoan(); renderCandidates(); } });   // 其他州：城市的新租约中位数（买 / 租对比的默认租金）
  // 在风水页调了朝向 / 建成年份以后回到这一页（同一个分页返回，或另一个分页里改的）：只重查有变化的那几间的风水
  window.addEventListener("storage", e => { if (FS_READY && e.key === FS.HH_KEY) syncFengshui(); });
  window.addEventListener("pageshow", e => { if (e.persisted) syncFengshui(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncFengshui(); });
})();
