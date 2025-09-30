sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/table/Table",
    "sap/ui/table/Column"
], (Controller, JSONModel, MessageToast, Table, Column) => {
    "use strict";

    return Controller.extend("project1.controller.View1", {
        onInit: function () {
            this.getView().setModel(new sap.ui.model.json.JSONModel({ sites: [], selectedPackingSites: [] }), "JSONModel");
            var oData = {
                summary: [],
                track: [],
                audit: [],
                activity: []
            };

            // Reports
            this._reportTitles = {
                summary: "Packaging and Release Site Summary Report",
                track: "Track Wise Report",
                audit: "Audit Trail Report",
                activity: "Packaging and Release Site Activity"
            };

            // column Mapping 
            this._columnMapping = {
                batchNo: "Batch No.",
                comments: "Comments",
                compCode: "Component Code",
                createdAt: "Created At",
                createdBy: "Created By",
                createdDate: "Created Date",
                modifiedAt: "Modified At",
                modifiedBy: "Modified By",
                packingDate: "Packing Date",
                pkgSite: "Packaging Site",
                releaseDate: "Release Date",
                packagingSiteID: "Packaging Site ID",
                user: "User",
                lastActivityDate: "Last Activity Date",
                todayDate: "Today Date",
                daysFromToday: "Days From Today"
            };

            // Hide column to showing in table
            this._ignoredColumns = ["ID", "isdel"];

            var oModel = new sap.ui.model.json.JSONModel(oData);
            this.getView().setModel(oModel);

            this._currentKey = null;
            this._oSelectedCard = null;

            // on load page only filterbar showing 
            this.byId("filterBar").setVisible(true);
            this.byId("cardsRow").setVisible(true);
            this.byId("userTypeBox").setVisible(true);
            this.byId("tableContainer").setVisible(false);
            this.byId("downloadRow").setVisible(false);

            this.byId("changedByInput").setVisible(false);
            this.byId("auditToggleSelect").setVisible(false);
            this.byId("createdByInput").setVisible(false);

            this._loadSitesFromBackend();
        },

        _loadSitesFromBackend: function () {
            const oODataModel = this.getOwnerComponent().getModel("odata") || this.getOwnerComponent().getModel();
            const sBase = oODataModel.sServiceUrl.replace(/\/?$/, "/");
            const sUrl = sBase + "T_PackagingSite";
            jQuery.ajax({
                url: sUrl,
                type: "GET",
                contentType: "application/json",
                success: (oData) => {
                    const aRows = oData.value || oData.d?.results || [];
                    const aSites = aRows.map(r => ({
                        packingSiteId: r.pkgSite,
                        packingSiteName: r.pkgSiteName
                    }));

                    const oJSON = this.getView().getModel("JSONModel");
                    oJSON.setProperty("/sites", aSites);
                },
                error: (oErr) => {
                    sap.m.MessageBox.error("Failed to load T_PackagingSite: " + (oErr.responseText || oErr.statusText));
                }
            });
        },


        onProductInputClick: function () {
            if (!this._oValueHelpDialog) {
                this._oValueHelpDialog = sap.ui.xmlfragment("project1.fragment.PackingSiteCode", this);
                this.getView().addDependent(this._oValueHelpDialog);
            }

            this._oValueHelpDialog.open();
            this._reselectInDialog();
        },

        _reselectInDialog: function () {
            var fnApply = function () {
                var oJSON = this.getView().getModel("JSONModel");
                var aSelectedIds = oJSON.getProperty("/selectedPackingSites") || [];
                var aItems = this._oValueHelpDialog.getItems();

                // Clear & apply
                aItems.forEach(function (oItem) { oItem.setSelected(false); });
                aItems.forEach(function (oItem) {
                    var oObj = oItem.getBindingContext("JSONModel")?.getObject();
                    if (oObj && aSelectedIds.indexOf(oObj.packingSiteId) !== -1) {
                        oItem.setSelected(true);
                    }
                });
            }.bind(this);

            // Try immediately (covers already-bound cases) …
            fnApply();
            // …and once when the items binding changes (covers late/filtered cases)
            var oBinding = this._oValueHelpDialog.getBinding("items");
            if (oBinding && oBinding.attachEventOnce) {
                oBinding.attachEventOnce("change", fnApply);
            } else {
                // Fallback microtask tick
                setTimeout(fnApply, 0);
            }
        },


        onPackingSiteSearch: function (oEvent) {
            var sValue = oEvent.getParameter("value") || "";
            var oFilter = new sap.ui.model.Filter({
                filters: [
                    new sap.ui.model.Filter("packingSiteId", sap.ui.model.FilterOperator.Contains, sValue),
                    new sap.ui.model.Filter("packingSiteName", sap.ui.model.FilterOperator.Contains, sValue)
                ],
                and: false
            });
            oEvent.getSource().getBinding("items").filter(oFilter);
        },


        onPackingSiteSelect: function (oEvent) {
            var aCtx = oEvent.getParameter("selectedContexts") || [];
            var aIds = aCtx.map(function (c) { return c.getObject().packingSiteId; });

            // tokens
            var oMI = this.byId("packagingsiteInput");
            oMI.removeAllTokens();
            aCtx.forEach(function (c) {
                var o = c.getObject();
                oMI.addToken(new sap.m.Token({ key: o.packingSiteId, text: o.packingSiteId }));
            });

            // source of truth
            this.getView().getModel("JSONModel").setProperty("/selectedPackingSites", aIds);
        },


        onPackingSiteTokensUpdate: function (oEvent) {
            if (oEvent.getParameter("type") !== "removed") return;

            var oJSON = this.getView().getModel("JSONModel");
            var aIds = oJSON.getProperty("/selectedPackingSites") || [];

            (oEvent.getParameter("removedTokens") || []).forEach(function (t) {
                aIds = aIds.filter(function (k) { return k !== t.getKey(); });
            });

            oJSON.setProperty("/selectedPackingSites", aIds);

            if (this._oValueHelpDialog && this._oValueHelpDialog.isOpen && this._oValueHelpDialog.isOpen()) {
                this._reselectInDialog();
            }
        },


        onFromDateChange: function (oEvent) {
            var oFromDate = oEvent.getSource().getDateValue();
            var oToDatePicker = this.byId("toDate");

            if (oFromDate) {
                // enable To Date
                oToDatePicker.setEnabled(true);
                // also restrict min date
                oToDatePicker.setMinDate(oFromDate);
            } else {
                // reset To Date if From Date cleared
                oToDatePicker.setValue("");
                oToDatePicker.setEnabled(false);
            }
        },

        onToDateChange: function (oEvent) {
            var oToDate = oEvent.getSource().getDateValue();
            var oFromDate = this.byId("fromDate").getDateValue();

            if (!oFromDate && oToDate) {
                sap.m.MessageToast.show("Please select From Date first");
                oEvent.getSource().setValue(""); // reset To Date
            }
        },


        onPressGo: async function () {
            var oFrom = this.byId("fromDate").getDateValue();
            var oTo = this.byId("toDate").getDateValue();

            if (!oFrom || !oTo) {
                sap.m.MessageToast.show("Please select both From and To dates");
                return;
            }
            if (oFrom > oTo) {
                sap.m.MessageToast.show("From Date cannot be greater than To Date");
                return;
            }

            // include the whole "To" day
            oTo = new Date(oTo.getTime());
            oTo.setHours(23, 59, 59, 999);

            // --- helpers ---
            var fmtDate = function (d) {

                var y = d.getFullYear();
                var m = String(d.getMonth() + 1).padStart(2, "0");
                var day = String(d.getDate()).padStart(2, "0");
                return y + "-" + m + "-" + day;
            };

            var escapeODataLiteral = function (s) {
                return String(s).replace(/'/g, "''");
            };


            var aIds = this.getView().getModel("JSONModel").getProperty("/selectedPackingSites") || [];

            //             if (!aIds.length) { sap.m.MessageToast.show("Please select at least one Packaging Site"); return; }

            // Build filter parts
            // NOTE: change `pgSite` to your real entity property (e.g., pkgSite) if different
            var sSites =
                aIds.length
                    ? "pkgSite in (" + aIds.map(function (id) {
                        return "'" + escapeODataLiteral(id) + "'";
                    }).join(",") + ")"
                    : ""; // if none selected, omit this part

            var sFrom = "createdDate ge '" + fmtDate(oFrom) + "'";
            var sTo = "createdDate le '" + fmtDate(oTo) + "'";

            var aParts = [];
            if (sSites) { aParts.push(sSites); }
            aParts.push(sFrom, sTo);

            var sFilter = aParts.join(" and ");

            // Prefer standard OData: $filter (your sample showed "filter=", which is non-standard)
//          var sUrl = "/odata/v4/cmo/BatchData?$filter=" + encodeURIComponent(sFilter);
            // Optional: add $orderby / $top etc.
            // sUrl += "&$orderby=createdDate desc";

            var that = this;
            this._filteredData = {};

            var sKey = this._currentKey;

            if (!sKey || sKey === "null") {
                sKey = "summary";
            }

            var oModel = this.getView().getModel();
            var aData = [];

            if (sKey === "summary") {
                var oMultiInput = this.byId("packagingsiteInput");

                // 1. Tokens + typed text
                var aTokens = oMultiInput.getTokens() || [];
                var aPkgSites = aTokens.map(function (oToken) {
                    return oToken.getKey() || oToken.getText();
                });

                var sRawValue = oMultiInput.getValue().trim();
                if (sRawValue) {
                    aPkgSites.push(sRawValue);
                }

                console.log(" Final Packaging Sites:", aPkgSites);

                var oFrom = this.byId("fromDate").getDateValue();
                var oTo = this.byId("toDate").getDateValue();

                var fmtDate = function (d) {
                    var y = d.getFullYear();
                    var m = String(d.getMonth() + 1).padStart(2, "0");
                    var day = String(d.getDate()).padStart(2, "0");
                    return `${y}-${m}-${day}`;
                };

                var sFrom = fmtDate(oFrom);
                var sTo = fmtDate(oTo);

                 console.log("oFrom : "+oFrom+" oTo : "+oTo);
                console.log("sFrom : "+sFrom+" sTo : "+sTo);
                
               
                var sPkgSites = aPkgSites.length
                    ? aPkgSites.map(s => `'${s.replace(/'/g, "''")}'`).join(",")
                    : "";

                var sUrl = "";
                var userType = this.byId("userTypeSelect").getSelectedKey();

                if (userType === "CMO") {
                    sUrl = `/odata/v4/document/BatchData?$filter=pkgSite in (${sPkgSites}) and createdDate ge '${sFrom}' and createdDate le '${sTo}'`;
                    console.log(" Summary CMO URL:", sUrl);
                }

                const aData = await this._loadSummary(sUrl) || oModel.getProperty("/summary");
                this.byId("summaryFilterBar").setVisible(true);
                this.byId("tableContainer").setVisible(true);
                this.byId("downloadRow").setVisible(true);

                console.log("aData :: ", aData);

                this._createTable(sKey, aData);
            }

            else if (sKey === "track") {
                this.byId("trackFilterBar").setVisible(true);
                this.byId("tableContainer").setVisible(true);
                this.byId("downloadRow").setVisible(true);

                const aData = await this._loadTrackwiseReport(oFrom, oTo);

                this._createTable("track", aData);
            }
            else if (sKey === "audit") {
                console.log("sKey = ", sKey);

                this.byId("tableContainer").setVisible(true);
                this.byId("downloadRow").setVisible(true);

                if (sKey === "audit") {
                    this.byId("auditFilterBar").setVisible(true);

                    let auditToggleData = this.byId("auditToggleSelect").getSelectedKey();
                    console.log(" Selected Key: ", auditToggleData);

                    let user = this.byId("changedByBox").getValue();
                    let sFrom = this.byId("fromDate").getValue();
                    let sTo = this.byId("toDate").getValue();

                    (async () => {
                        let url = "";

                        if (auditToggleData === "batch") {
                            // Batch filter
                            url =
                                "/odata/v4/document/AuditTrial?$filter=" +
                                "createdBy in ('" + user + "') and " +
                                "createdDate ge '" + sFrom + "' and " +
                                "createdDate le '" + sTo + "'";

                            console.log("Batch URL: ", url);
                        } else {
                            url = `/odata/v4/document/AuditTrial?$filter=
                                    changedBy in ('${user}') and
                                    createdDate ge '${sFrom}' and
                                    createdDate le '${sTo}'`;

                            url = url.replace(/\s+/g, " ");
                            console.log("Packaging URL: ", url);
                        }
                       
                        const audit = await this._loadAuditData(url);

                        this._createTable("audit", audit);
                    })();
                }
            }

            else if (sKey === "activity") {
                this.byId("activityFilterBar").setVisible(true);
                this.byId("tableContainer").setVisible(true);
                this.byId("downloadRow").setVisible(true);

                
                var aCreatedBy = this.byId("createdByBox").getValue();   
                var aPkgSite = this.byId("packagingsite").getValue(); 
                var sFrom = this.byId("fromDate").getValue();    
                var sTo = this.byId("toDate").getValue();       

                var aCreatedBys = aCreatedBy ? [aCreatedBy] : [];
                var aPkgSites = aPkgSite ? [aPkgSite] : [];

                console.log("Created By : " + aCreatedBy + " PkgSite : " + aPkgSites);

               
                const activity = await this._loadActivityData(aPkgSites, aCreatedBys, sFrom, sTo);
                console.log("Activity Data :", activity);
                this._createTable("activity", activity);
            }

        },


        _loadSummary: async function (sUrl) {
            try {
                console.log("sURL ::" + sUrl);
                const oResponse = await $.ajax({
                    url: sUrl,
                    method: "GET",
                    contentType: "application/json"
                });

                var aSummary = oResponse.value || [];

                var aColumnOrder = [
                    "batchNo",
                    "compCode",
                    "releaseDate",
                    "packingDate",
                    "createdAt",
                    "pkgSite",
                    "comments",
                    "createdBy",
                    "modifiedAt",
                    "modifiedBy"
                ];

                function formatDate(value) {
                    if (!value) return "";
                    var oDate = new Date(value);
                    if (isNaN(oDate.getTime())) return value;
                    var dd = String(oDate.getDate()).padStart(2, "0");
                    var mm = String(oDate.getMonth() + 1).padStart(2, "0");
                    var yyyy = oDate.getFullYear();
                    return dd + "/" + mm + "/" + yyyy;  // ✅ dd/mm/yyyy format
                }

                var aReordered = aSummary.map(function (item) {
                    var newObj = {};
                    aColumnOrder.forEach(function (key) {
                        var val = item[key] || "";

                        // ✅ Date/At fields ko format karo
                        if (/date|at/i.test(key)) {
                            newObj[key] = formatDate(val);
                        } else {
                            newObj[key] = val;
                        }
                    });
                    return newObj;
                });

                console.log("✅ Reordered & Formatted Summary:", aReordered);

                var oModel = this.getView().getModel();
                oModel.setProperty("/summary", aReordered);


                this._filteredData.summary = aReordered;
                console.log("Filters Summary Data :: ", this._filteredData.summary);

                return aReordered; // ✅ data return kar raha hoon
            } catch (err) {
                console.error("❌ Error loading BatchData:", err);
                this.getView().getModel().setProperty("/summary", []);
                this._filteredData.summary = [];
                return [];
            }
        },


        _loadTrackwiseReport: async function (oFrom, oTo) {
            try {
                const res = await $.ajax({
                    url: "/odata/v4/document/GetTrackwiseReport",
                    method: "POST",
                    contentType: "application/json",
                    data: JSON.stringify({
                        fromDate: oFrom.toISOString().split("T")[0],
                        toDate: oTo.toISOString().split("T")[0]
                    })
                });

                var aTrack = res.results || [];

                // ✅ Define required column order
                var aColumnOrder = [
                    "Packging Site Component Code", // Component Code
                    "Batch No. of First Packaging",
                    "Date of First Packaging",
                    "Batch No. of First Release",
                    "Date of First Release",
                    "Batch No. of Last Packaging",
                    "Date of Last Packaging",
                    "Batch No. of Last Release",
                    "Date of Last Release",
                    "Packaging Site Code",
                    "Packaging Site Name"
                ];

                //  Date format helper
                function formatDate(value) {
                    if (!value) return "";
                    var oDate = new Date(value);
                    if (isNaN(oDate.getTime())) return value;
                    var dd = String(oDate.getDate()).padStart(2, "0");
                    var mm = String(oDate.getMonth() + 1).padStart(2, "0");
                    var yyyy = oDate.getFullYear();
                    return dd + "/" + mm + "/" + yyyy;
                }

                //  Reorder + Format dates
                var aReordered = aTrack.map(function (item) {
                    var newObj = {};
                    aColumnOrder.forEach(function (key) {
                        var val = item[key] || "";
                        if (/date/i.test(key)) {
                            newObj[key] = formatDate(val);
                        } else {
                            newObj[key] = val;
                        }
                    });
                    return newObj;
                });

                console.log("✅ Trackwise Report (Formatted):", aReordered);

                // ✅ Set to model
                this.getView().getModel().setProperty("/track", aReordered);
                this._filteredData.track = aReordered;

                return aReordered; // ✅ data return
            } catch (err) {
                console.error("❌ Error loading Trackwise Report:", err);
                this.getView().getModel().setProperty("/track", []);
                this._filteredData.track = [];
                return [];
            }
        },

        // 🔹 Audit Data Loader
        _loadAuditData: async function (url) {
            try {
                const resAudit = await $.ajax({
                    url: url,
                    method: "GET",
                    contentType: "application/json",
                    context: this
                });

                var aAudit = resAudit.value || [];

                var aColumnOrder = [
                    "batchNo",
                    "compCode",
                    "releaseDate",
                    "packingDate",
                    "createdAt",
                    "pkgSite",
                    "comments",
                    "createdBy",
                    "modifiedAt",
                    "modifiedBy"
                ];

                function formatDate(value) {
                    if (!value) return "";
                    var oDate = new Date(value);
                    if (isNaN(oDate.getTime())) return value;
                    var dd = String(oDate.getDate()).padStart(2, "0");
                    var mm = String(oDate.getMonth() + 1).padStart(2, "0");
                    var yyyy = oDate.getFullYear();
                    return dd + "/" + mm + "/" + yyyy;
                }

                var aReorderedAudit = aAudit.map(function (item) {
                    var newObj = {};
                    aColumnOrder.forEach(function (key) {
                        var val = item[key] || "";
                        if (/date|at/i.test(key)) {
                            newObj[key] = formatDate(val);
                        } else {
                            newObj[key] = val;
                        }
                    });
                    return newObj;
                });

                this.getView().getModel().setProperty("/audit", aReorderedAudit);
                this._filteredData.audit = aReorderedAudit;

                console.log("✅ Audit Data (Formatted):", aReorderedAudit);
                return aReorderedAudit;

            } catch (err) {
                console.error("❌ Error loading Audit Data:", err);
                this._filteredData.audit = [];
                return [];
            }
        },

        // 🔹 Activity Data Loader
        _loadActivityData: async function (aPkgSites, aCreatedBys, sFrom, sTo) {

            try {


                function formatDateForUI(value) {
                    if (!value) return "";
                    var oDate = new Date(value);
                    if (isNaN(oDate.getTime())) return value;
                    var dd = String(oDate.getDate()).padStart(2, "0");
                    var mm = String(oDate.getMonth() + 1).padStart(2, "0");
                    var yyyy = oDate.getFullYear();
                    return `${dd}/${mm}/${yyyy}`;
                }

                //  Payload 
                const payload = {
                    pkgSites: aPkgSites || [],
                    createdBys: aCreatedBys || []
                };

                console.log("Activity Report Payload:", payload);

                const resActivity = await $.ajax({
                    url: "/odata/v4/document/activityReport",
                    method: "POST",
                    contentType: "application/json",
                    data: JSON.stringify(payload),
                    context: this
                });

                var aActivity = resActivity.value || resActivity;

                // ✅ Format response for UI
                var aFormattedActivity = aActivity.map(function (item) {
                    var newObj = { ...item };
                    ["lastActivityDate", "todayDate"].forEach(function (field) {
                        if (newObj[field]) {
                            newObj[field] = formatDateForUI(newObj[field]);
                        }
                    });
                    return newObj;
                });

                this._filteredData.activity = aFormattedActivity;

                console.log("✅ Activity Data (Formatted):", aFormattedActivity);
                return aFormattedActivity;

            } catch (err) {
                console.error("❌ Error loading Activity Data:", err);
                this._filteredData.activity = [];
                return [];
            }
        },

        _parseDate: function (sDate) {
            if (!sDate) return null;
            var parts = sDate.split("/"); // dd/mm/yyyy
            if (parts.length !== 3) return null;
            return new Date(parts[2], parts[1] - 1, parts[0]);
        },



        // after click on reset button
        onFilterReset: function () {

            this.byId("packagingsiteInput").removeAllTokens();



            this.byId("fromDate").setValue("");
            this.byId("toDate").setValue("");

            //  this.byId("cardsRow").setVisible(false);
            this.byId("tableContainer").setVisible(false);
            this.byId("downloadRow").setVisible(false);

            this.byId("summaryFilterBar").setVisible(false);
            this.byId("trackFilterBar").setVisible(false);
            this.byId("auditFilterBar").setVisible(false);
            this.byId("activityFilterBar").setVisible(false);

            this.byId("filterBatchNo").setValue("");
            this.byId("filterComponent").setValue("");
            this.byId("filterSite").setValue("");
            this.byId("filterCreatedBy").setValue("");

            if (this.byId("trackComponent")) this.byId("trackComponent").setValue("");
            if (this.byId("trackBatchFirst")) this.byId("trackBatchFirst").setValue("");
            if (this.byId("trackDateFirst")) this.byId("trackDateFirst").setValue("");
            if (this.byId("trackBatchRelease")) this.byId("trackBatchRelease").setValue("");

            if (this.byId("auditUser")) this.byId("auditUser").setValue("");
            if (this.byId("auditAction")) this.byId("auditAction").setValue("");
            if (this.byId("auditDate")) this.byId("auditDate").setValue("");
            if (this.byId("auditSite")) this.byId("auditSite").setValue("");

            if (this.byId("activitySite")) this.byId("activitySite").setValue("");
            if (this.byId("activityDetail")) this.byId("activityDetail").setValue("");
            if (this.byId("activityCreatedBy")) this.byId("activityCreatedBy").setValue("");
            if (this.byId("activityCreatedDate")) this.byId("activityCreatedDate").setValue("");

            this._filteredData = null;
            this._currentKey = null;

            //   this.byId("filterBar").setVisible(true);
            // this.byId("cardsRow").setVisible(true);
        },

        // select icon Tabs
        onIconTabSelect: function (oEvent) {

            var sKey = oEvent.getParameter("key");
            this._currentKey = sKey;

            this.byId("summaryFilterBar").setVisible(false);
            this.byId("trackFilterBar").setVisible(false);
            this.byId("auditFilterBar").setVisible(false);
            this.byId("activityFilterBar").setVisible(false);

            var oModel = this.getView().getModel();
            var aData = [];

            if (sKey === "summary") {
                this.byId("summaryFilterBar").setVisible(false);
                aData = (this._filteredData && this._filteredData.summary)
                    ? this._filteredData.summary
                    : (oModel.getProperty("/summary") || []);
                this.byId("fromDate").setValue("");
                this.byId("toDate").setValue("");
                this.byId("packagingsiteInput").setVisible(true);
                this.byId("userTypeBox").setVisible(true);

                this.byId("tableContainer").setVisible(false);
                this.byId("downloadRow").setVisible(false);

                this.byId("packagingSiteBox").setVisible(false);
                this.byId("changedByInput").setVisible(false);
                this.byId("auditToggleSelect").setVisible(false);
                this.byId("createdByInput").setVisible(false);

            } else if (sKey === "track") {

                aData = (this._filteredData && this._filteredData.track)
                    ? this._filteredData.track
                    : (oModel.getProperty("/track") || []);
                this.byId("fromDate").setValue("");
                this.byId("toDate").setValue("");

                this.byId("trackFilterBar").setVisible(false);
                this.byId("packagingsiteInput").setVisible(false);
                this.byId("userTypeBox").setVisible(false);
                this.byId("tableContainer").setVisible(false);
                this.byId("downloadRow").setVisible(false);
                this.byId("packagingSiteBox").setVisible(false);
                this.byId("changedByInput").setVisible(false);
                this.byId("createdByInput").setVisible(false);
                this.byId("auditToggleSelect").setVisible(false);
                

            } else if (sKey === "audit") {
                this.byId("auditFilterBar").setVisible(false);
                this.byId("changedByInput").setVisible(true);
                this.byId("auditToggleSelect").setVisible(true);
                this.byId("userTypeBox").setVisible(false);
                this.byId("packagingsiteInput").setVisible(false);
                aData = (this._filteredData && this._filteredData.audit)
                    ? this._filteredData.audit
                    : (oModel.getProperty("/audit") || []);
                this.byId("fromDate").setValue("");
                this.byId("toDate").setValue("");

                this.byId("tableContainer").setVisible(false);
                this.byId("downloadRow").setVisible(false);
                this.byId("packagingSiteBox").setVisible(false);
                this.byId("createdByInput").setVisible(false);



            } else if (sKey === "activity") {
                this.byId("activityFilterBar").setVisible(false);
                aData = (this._filteredData && this._filteredData.activity)
                    ? this._filteredData.activity
                    : (oModel.getProperty("/activity") || []);
                this.byId("fromDate").setValue("");
                this.byId("toDate").setValue("");

                this.byId("tableContainer").setVisible(false);
                this.byId("downloadRow").setVisible(false);
                this.byId("packagingsiteInput").setVisible(false);
                this.byId("changedByInput").setVisible(false);
                this.byId("auditToggleSelect").setVisible(false);
                this.byId("userTypeBox").setVisible(false);
                this.byId("changedByInput").setVisible(false);

                this.byId("packagingSiteBox").setVisible(true);

                this.byId("createdByInput").setVisible(true);

            }

            this._createTable(sKey, aData);
        },


        // after click on cards set Visible true
        onCardPress: function (oEvent) {
            // ✅ IconTabBar se key directly aata hai
            var sKey = oEvent.getParameter("key");
            this._currentKey = sKey;

            // abhi sirf tab select pe table show hoga
            this.byId("tableContainer").setVisible(true);
            this.byId("downloadRow").setVisible(true);

            var oModel = this.getView().getModel();
            var aData = (this._filteredData && this._filteredData[sKey])
                ? this._filteredData[sKey]
                : oModel.getData()[sKey];

            this._createTable(sKey, aData);
        },

        // Create Table
        _createTable: function (sKey, aData) {
            var that = this;

            console.log("Created Table Data : ", aData);

            var sTitle = this._reportTitles[sKey] || (sKey.toUpperCase() + " Data");

            var oTable = new sap.ui.table.Table({
                title: new sap.m.Toolbar({
                    content: [
                        new sap.m.Title({ text: sTitle, level: "H3" }),
                        new sap.m.ToolbarSpacer(),
                        new sap.m.Button({
                            text: "Download",
                            icon: "sap-icon://download",
                            type: "Ghost",
                            press: function (oEvent) {
                                that._currentKey = sKey;
                                that.onDownloadPress(oEvent);
                            }
                        })
                    ]
                }),
                visibleRowCountMode: "Fixed",
                visibleRowCount: 8,
                minAutoRowCount: 5,
                columnHeaderVisible: true,
                selectionMode: "None",
                enableColumnReordering: true,
                width: "100%",   // ✅ Full width
                rowHeight: 15
            });

            if (!aData || aData.length === 0) {
                oTable.addColumn(new sap.ui.table.Column({
                    label: new sap.m.Label({ text: "" }),
                    template: new sap.m.Text({ text: "—" })
                }));

                this.byId("tableContainer").removeAllItems();
                this.byId("tableContainer").addItem(oTable);
                return;
            }

            var aKeys = Object.keys(aData[0]);
            aKeys.forEach(function (sColKey) {
                if (that._ignoredColumns && that._ignoredColumns.includes(sColKey)) {
                    return;
                }

                var sColLabel = that._columnMapping[sColKey] || sColKey;

                var oColumn = new sap.ui.table.Column({
                    label: new sap.m.Label({ text: sColLabel }),
                    sortProperty: sColKey,
                    showSortMenuEntry: true,
                    showFilterMenuEntry: false,
                    template: new sap.m.Text({ text: "{" + sColKey + "}", wrapping: true })
                });

                oTable.addColumn(oColumn);
            });

            var oModel = new sap.ui.model.json.JSONModel({ rows: aData });
            oTable.setModel(oModel);
            oTable.bindRows("/rows");

            // ✅ Equal column width adjustment after rendering
            oTable.attachEventOnce("rowsUpdated", function () {
                setTimeout(function () {
                    var iTableWidth = oTable.$().width();
                    var aColumns = oTable.getColumns();
                    var iColCount = aColumns.length;

                    if (iColCount > 0 && iTableWidth > 0) {
                        var iEqualWidth = Math.floor(iTableWidth / iColCount) + "px";

                        aColumns.forEach(function (oCol) {
                            oCol.setWidth(iEqualWidth);
                        });
                    }
                }, 200);
            });

            this.byId("tableContainer").removeAllItems();
            oTable.addStyleClass("customDataTable");
            this.byId("tableContainer").addItem(oTable);
        },

        // showing select option for download 
        onDownloadPress: function (oEvent) {
            var that = this;
            if (!this._currentKey) {
                sap.m.MessageToast.show("Please select a card first");
                return;
            }

            if (!this._oActionSheet) {
                this._oActionSheet = new sap.m.ActionSheet({
                    placement: sap.m.PlacementType.Top,
                    buttons: [
                        new sap.m.Button({
                            text: "Download as PDF",
                            press: function () { that._downloadFile("pdf"); }
                        }),
                        new sap.m.Button({
                            text: "Download as Excel",
                            press: function () { that._downloadFile("excel"); }
                        }),
                        new sap.m.Button({
                            text: "Download as CSV",
                            press: function () { that._downloadFile("csv"); }
                        })
                    ]
                });
            }
            this._oActionSheet.openBy(oEvent.getSource()); // ✅ button ke upar ActionSheet open hoga
        },

        // Get Current Table Data
        _getCurrentTableData: function () {
            if (!this._currentKey) return [];

            var oTable = this.byId("tableContainer").getItems()[0];
            if (!oTable) return [];

            var oBinding = oTable.getBinding("rows");
            if (!oBinding) return [];

            return oBinding.getContexts().map(function (oContext) {
                return oContext.getObject();
            });
        },

        // after click on download button
        _downloadFile: function (sType) {
            var aData = this._getCurrentTableData();
            if (!aData || aData.length === 0) {
                sap.m.MessageToast.show("No data to download");
                return;
            }
            var sTitle = this._reportTitles[this._currentKey] || (this._currentKey.toUpperCase() + " Report");

            if (sType === "csv") {
                this._exportCSV(aData, sTitle);
            } else if (sType === "excel") {
                this._exportExcel(aData, sTitle);
            } else if (sType === "pdf") {
                this._exportPDF(aData, sTitle);
            }
        },

        //Download as CSV
        _exportCSV: function (aData, sTitle) {
            var that = this;
            var aCols = Object.keys(aData[0]).filter(function (key) {
                return !(that._ignoredColumns && that._ignoredColumns.includes(key));
            });

            var aHeaders = aCols.map(function (key) {
                return that._columnMapping[key] || key;
            });
            var sCsv = aHeaders.join(",") + "\n";

            aData.forEach(function (oRow) {
                var aVals = aCols.map(function (key) { return oRow[key]; });
                sCsv += aVals.join(",") + "\n";
            });

            var blob = new Blob([sCsv], { type: "text/csv;charset=utf-8;" });
            var link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = sTitle + ".csv";
            link.click();
        },

        // Download as Excel
        _exportExcel: function (aData, sTitle) {
            var that = this;
            var aCols = Object.keys(aData[0]).filter(function (key) {
                return !(that._ignoredColumns && that._ignoredColumns.includes(key));
            });

            var sExcel = '<table border="1"><tr>';
            aCols.forEach(function (col) {
                var sLabel = that._columnMapping[col] || col;
                sExcel += "<th>" + sLabel + "</th>";
            });
            sExcel += "</tr>";

            aData.forEach(function (oRow) {
                sExcel += "<tr>";
                aCols.forEach(function (key) {
                    sExcel += "<td>" + (oRow[key] || "") + "</td>";
                });
                sExcel += "</tr>";
            });
            sExcel += "</table>";

            var blob = new Blob([sExcel], { type: "application/vnd.ms-excel" });
            var link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = sTitle + ".xls";
            link.click();
        },

        // Download as PDF
        _exportPDF: function (aData, sTitle) {
            var that = this;
            if (!aData || !aData.length) { return; }

            function escHtml(str) {
                if (str === null || str === undefined) return "";
                return String(str)
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/"/g, "&quot;")
                    .replace(/'/g, "&#39;");
            }

            var aCols = Object.keys(aData[0]).filter(function (key) {
                return !(that._ignoredColumns && that._ignoredColumns.includes(key));
            });

            var sLogoPath = sap.ui.require.toUrl("project1/img/Viatrislogo.jpeg");
            var sBgPath = sap.ui.require.toUrl("project1/img/background_img.jpeg");

            // Table build
            var sTable = "<table><thead><tr>";
            aCols.forEach(function (col) {
                var sLabel = that._columnMapping && that._columnMapping[col] ? that._columnMapping[col] : col;
                sTable += "<th>" + escHtml(sLabel) + "</th>";
            });
            sTable += "</tr></thead><tbody>";

            aData.forEach(function (oRow) {
                sTable += "<tr>";
                aCols.forEach(function (key) {
                    sTable += "<td>" + escHtml(oRow[key] || "") + "</td>";
                });
                sTable += "</tr>";
            });
            sTable += "</tbody></table>";

            var sStyle = `
        <style>
            @page { size: A4 landscape; margin: 0; }
            html, body {
                height: 100%;
                margin: 0;
                padding: 0;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            body {
                margin: 0;
                padding: 20px;
                box-sizing: border-box;
                position: relative;
            }
            body::before {
                content: "";
                position: fixed;
                top: 0; left: 0; right: 0; bottom: 0;
                background-image: url('${sBgPath}');
                background-position: center;
                background-repeat: no-repeat;
                background-size: cover;
                z-index: -1;
            }
            .container { width:100%; }
            .header { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
            .header h3 { margin:0; font-size:20px; }
            .logo { height:60px; }
            table { width:100%; border-collapse: collapse; background: transparent; }
            thead th { font-weight:bold; }
            th, td {
                border:1px solid #000;
                padding:6px 8px;
                background: transparent !important;
                color: #000;
                word-wrap: break-word;
                white-space: normal;
            }
            tr { page-break-inside: avoid; }
        </style>
        `;

            var sHeaderHtml = '<div class="header">' +
                '<h3>' + escHtml(sTitle) + '</h3>' +
                '<img class="logo" src="' + sLogoPath + '" alt="Logo" style="height:100px;" />' +
                '</div>';

            var fullHtml = "<!doctype html><html><head><meta charset='utf-8'><title>" + escHtml(sTitle) + "</title>" + sStyle + "</head><body>" +
                "<div class='container'>" + sHeaderHtml + sTable + "</div>" +
                "</body></html>";

            // ✅ Create hidden iframe
            var iframe = document.createElement('iframe');
            iframe.style.position = "fixed";
            iframe.style.right = "0";
            iframe.style.bottom = "0";
            iframe.style.width = "0";
            iframe.style.height = "0";
            iframe.style.border = "0";
            document.body.appendChild(iframe);

            // Write content to iframe
            iframe.contentDocument.open();
            iframe.contentDocument.write(fullHtml);
            iframe.contentDocument.close();

            // Print after small delay
            setTimeout(function () {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();

                // remove iframe after print (cleanup)
                setTimeout(function () {
                    document.body.removeChild(iframe);
                }, 2000);
            }, 700);
        },

        // ---------------- SUMMARY FILTERS ----------------
        onAddFilterPress: function (oEvent) {
            var that = this;

            if (!this._oFilterSheet) {
                var aFields = [
                    "releaseDate", "packingDate", "createdAt", "modifiedAt",
                    "comments", "modifiedBy"
                ];

                var aButtons = aFields.map(function (sField) {
                    return new sap.m.Button({
                        text: that._columnMapping[sField] || sField,
                        press: function () { that._addFilterField(sField); }
                    });
                });

                this._oFilterSheet = new sap.m.ActionSheet({
                    title: "Add Filter",
                    showCancelButton: true,
                    buttons: aButtons
                });
                this.getView().addDependent(this._oFilterSheet);
            }
            this._oFilterSheet.openBy(oEvent.getSource());
        },

        _addFilterField: function (sField) {
            this._summaryDynamicFilters = this._summaryDynamicFilters || {};

            if (this._summaryDynamicFilters[sField]) {
                sap.m.MessageToast.show((this._columnMapping[sField] || sField) + " filter already added");
                return;
            }

            var sFullId = this.getView().createId("filter" + sField);

            var oLabel = new sap.m.Label({
                text: (this._columnMapping[sField] || sField) + ":"
            }).addStyleClass("sapUiTinyMarginEnd");

            var oControl;
            var aDateFields = ["releaseDate", "packingDate", "modifiedAt", "createdAt"];

            if (aDateFields.includes(sField)) {
                oControl = new sap.m.DateRangeSelection({
                    id: sFullId,
                    width: "215px",
                    valueFormat: "yyyy-MM-dd",
                    displayFormat: "dd/MM/yyyy",
                    change: this.onSummaryFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            } else {
                oControl = new sap.m.Input({
                    id: sFullId,
                    width: "150px",
                    liveChange: this.onSummaryFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            }

            this._summaryDynamicFilters[sField] = oControl;

            var oFilterRows = this.byId("filterRows");
            var aRows = oFilterRows.getItems();
            var oLastRow = aRows[aRows.length - 1];

            if (!oLastRow || oLastRow.getItems().length >= 8) {
                oLastRow = new sap.m.HBox({
                    alignItems: "Center",
                    class: "sapUiSmallMarginBottom"
                });
                oFilterRows.addItem(oLastRow);
            }
            oLastRow.addItem(oLabel);
            oLastRow.addItem(oControl);
        },


        onSummaryFilter: function () {
            var that = this;

            var aSource = (this._filteredData && this._filteredData.summary) ?
                this._filteredData.summary :
                (this.getView().getModel() && this.getView().getModel().getData().summary) || [];

            var aFiltered = aSource.filter(function (oItem) {
                var bMatch = true;

                // 🔹 Collect all filters (default + dynamic)
                var oAllFilters = Object.assign({}, that._summaryDynamicFilters || {});

                ["batchNo", "compCode", "pkgSite", "createdBy", "comments", "modifiedBy"].forEach(function (sKey) {
                    var oInput = that.byId("filter" + sKey);
                    if (oInput) {
                        oAllFilters[sKey] = oInput;
                    }
                });

                // 🔹 Apply filters
                Object.keys(oAllFilters).forEach(function (sField) {
                    var oControl = oAllFilters[sField];
                    if (oControl instanceof sap.m.DateRangeSelection) {
                        var dStart = oControl.getDateValue();
                        var dEnd = oControl.getSecondDateValue();
                        if (dStart && dEnd) {
                            var dField = that._parseDate(oItem[sField]);
                            if (!dField || dField < dStart || dField > dEnd) {
                                bMatch = false;
                            }
                        }
                    } else if (oControl instanceof sap.m.Input) {
                        var sVal = (oControl.getValue() || "").toLowerCase();
                        if (sVal) {
                            var sFieldVal = (oItem[sField] || "").toLowerCase();
                            if (!sFieldVal.includes(sVal)) {
                                bMatch = false;
                            }
                        }
                    }
                });

                return bMatch;
            });

            this._createTable("summary", aFiltered);
        },

        onSummaryFilterReset: function () {
            var that = this;

            ["batchNo", "compCode", "pkgSite", "createdBy", "comments", "modifiedBy"].forEach(function (sKey) {
                var oInput = that.byId("filter" + sKey);
                if (oInput) {
                    if (oInput.setValue) oInput.setValue("");
                    if (oInput.setDateValue) oInput.setDateValue(null);
                    if (oInput.setSecondDateValue) oInput.setSecondDateValue(null);
                }
            });

            var oFilterRows = this.byId("filterRows");
            oFilterRows.destroyItems();
            this._summaryDynamicFilters = {};

            var aSource = (this._filteredData && this._filteredData.summary) ?
                this._filteredData.summary :
                (this.getView().getModel() && this.getView().getModel().getData().summary) || [];

            this._createTable("summary", aSource);
        },

        _parseDate: function (sValue) {
            if (!sValue) return null;
            if (sValue instanceof Date) return new Date(sValue.getFullYear(), sValue.getMonth(), sValue.getDate());
            var d = new Date(sValue);
            return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
        },

        // ---------------- TRACK FILTERS ----------------
        onTrackAddFilter: function (oEvent) {
            var that = this;

            if (!this._oTrackFilterSheet) {
                this._oTrackFilterSheet = new sap.m.ActionSheet({
                    title: "Add Filter",
                    showCancelButton: true,
                    buttons: [
                        new sap.m.Button({ text: "Date of First Packaging", press: function () { that._addTrackFilterField("Date of First Packaging"); } }),
                        new sap.m.Button({ text: "Date of First Release", press: function () { that._addTrackFilterField("Date of First Release"); } }),
                        new sap.m.Button({ text: "Date of Last Packaging", press: function () { that._addTrackFilterField("Date of Last Packaging"); } }),
                        new sap.m.Button({ text: "Date of Last Release", press: function () { that._addTrackFilterField("Date of Last Release"); } }),
                        new sap.m.Button({ text: "Batch No. of Last Packaging", press: function () { that._addTrackFilterField("Batch No. of Last Packaging"); } }),
                        new sap.m.Button({ text: "Batch No. of Last Release", press: function () { that._addTrackFilterField("Batch No. of Last Release"); } }),
                        new sap.m.Button({ text: "Packaging Site Code", press: function () { that._addTrackFilterField("Packaging Site Code"); } }),
                        new sap.m.Button({ text: "Packaging Site Name", press: function () { that._addTrackFilterField("Packaging Site Name"); } })
                    ]
                });
                this.getView().addDependent(this._oTrackFilterSheet);
            }

            this._oTrackFilterSheet.openBy(oEvent.getSource());
        },


        _addTrackFilterField: function (sField) {
            this._trackDynamicFilters = this._trackDynamicFilters || {};

            if (this._trackDynamicFilters[sField]) {
                sap.m.MessageToast.show(sField + " filter already added");
                return;
            }

            var sFullId = this.getView().createId("track" + sField.replace(/\s+/g, "")); // remove spaces

            var oLabel = new sap.m.Label({ text: sField + ":" })
                .addStyleClass("sapUiTinyMarginBegin sapUiTinyMarginEnd");

            var oControl;
            var aDateFields = [
                "Date of First Packaging",
                "Date of First Release",
                "Date of Last Packaging",
                "Date of Last Release"
            ];

            if (aDateFields.includes(sField)) {
                oControl = new sap.m.DateRangeSelection({
                    id: sFullId,
                    width: "220px",
                    displayFormat: "dd/MM/yyyy",
                    valueFormat: "yyyy-MM-dd",
                    change: this.onTrackFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            } else {
                oControl = new sap.m.Input({
                    id: sFullId,
                    width: "150px",
                    liveChange: this.onTrackFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            }

            this._trackDynamicFilters[sField] = oControl;

            var oFilterRows = this.byId("trackFilterRows");
            var aRows = oFilterRows.getItems();
            var oLastRow = aRows[aRows.length - 1];

            if (!oLastRow || oLastRow.getItems().length >= 8) {
                oLastRow = new sap.m.HBox({
                    alignItems: "Center",
                    class: "sapUiSmallMarginBottom"
                });
                oFilterRows.addItem(oLastRow);
            }

            oLastRow.addItem(oLabel);
            oLastRow.addItem(oControl);
        },

        onTrackFilter: function () {
            var that = this;
            var oModel = this.getView().getModel();
            var aBaseData = (this._filteredData && this._filteredData.track)
                ? this._filteredData.track
                : oModel.getData().track;

            var aFiltered = aBaseData.filter(function (oItem) {
                var bMatch = true;

                // 🔹 default filters
                var sComp = (that.byId("trackPackgingSiteComponentCode")?.getValue() || "").toLowerCase();
                var sBatchFirstPkg = (that.byId("trackBatchNoOfFirstPackaging")?.getValue() || "").toLowerCase();
                var sBatchFirstRelease = (that.byId("trackBatchNoOfFirstRelease")?.getValue() || "").toLowerCase();

                if (sComp && !(oItem["Packging Site Component Code"] || "").toLowerCase().includes(sComp)) bMatch = false;
                if (sBatchFirstPkg && !(oItem["Batch No. of First Packaging"] || "").toLowerCase().includes(sBatchFirstPkg)) bMatch = false;
                if (sBatchFirstRelease && !(oItem["Batch No. of First Release"] || "").toLowerCase().includes(sBatchFirstRelease)) bMatch = false;

                // 🔹 dynamic filters
                if (that._trackDynamicFilters) {
                    Object.keys(that._trackDynamicFilters).forEach(function (sField) {
                        var oControl = that._trackDynamicFilters[sField];
                        if (oControl) {
                            if (oControl instanceof sap.m.DateRangeSelection) {
                                var dStart = oControl.getDateValue();
                                var dEnd = oControl.getSecondDateValue();
                                if (dStart && dEnd) {
                                    var dField = that._parseDate(oItem[sField]);
                                    if (!dField || dField < dStart || dField > dEnd) {
                                        bMatch = false;
                                    }
                                }
                            } else {
                                var sVal = (oControl.getValue() || "").toLowerCase();
                                if (sVal) {
                                    var sFieldVal = (oItem[sField] || "").toLowerCase();
                                    if (!sFieldVal.includes(sVal)) {
                                        bMatch = false;
                                    }
                                }
                            }
                        }
                    });
                }

                return bMatch;
            });

            this._createTable("track", aFiltered);
        },


        onTrackFilterReset: function () {
            var that = this;

            // reset default inputs
            [
                "PackgingSiteComponentCode",
                "BatchNoOfFirstPackaging",
                "BatchNoOfFirstRelease"
            ].forEach(function (sKey) {
                var oInput = that.byId("track" + sKey);
                if (oInput) {
                    if (oInput.setValue) oInput.setValue("");
                    if (oInput.setDateValue) oInput.setDateValue(null);
                    if (oInput.setSecondDateValue) oInput.setSecondDateValue(null);
                }
            });

            // destroy dynamic filters
            var oFilterRows = this.byId("trackFilterRows");
            oFilterRows.destroyItems();
            this._trackDynamicFilters = {};

            // refresh table
            var aSource = (this._filteredData && this._filteredData.track)
                ? this._filteredData.track
                : this.getView().getModel().getData().track;

            this._createTable("track", aSource);
        },


        _parseDate: function (sValue) {
            if (!sValue) return null;
            if (sValue instanceof Date) return new Date(sValue.getFullYear(), sValue.getMonth(), sValue.getDate());
            var d = new Date(sValue);
            return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
        },



        //====================== Audit Filter ======================
        onAuditAddFilter: function (oEvent) {
            var that = this;
            if (!this._oAuditFilterSheet) {
                this._oAuditFilterSheet = new sap.m.ActionSheet({
                    title: "Add Filter",
                    showCancelButton: true,
                    buttons: [
                        new sap.m.Button({ text: "Comments", press: () => that._addAuditFilterField("comments") }),
                        new sap.m.Button({ text: "Packaging Site", press: () => that._addAuditFilterField("pkgSite") }),
                        new sap.m.Button({ text: "Packing Date", press: () => that._addAuditFilterField("packingDate", true) }),
                        new sap.m.Button({ text: "Modified At", press: () => that._addAuditFilterField("modifiedAt", true) }),
                        new sap.m.Button({ text: "Created At", press: () => that._addAuditFilterField("createdAt", true) }),
                        new sap.m.Button({ text: "Release Date", press: () => that._addAuditFilterField("releaseDate", true) })
                    ]
                });
                this.getView().addDependent(this._oAuditFilterSheet);
            }
            this._oAuditFilterSheet.openBy(oEvent.getSource());
        },

        _addAuditFilterField: function (sField, bIsDate) {
            this._auditDynamicFilters = this._auditDynamicFilters || {};

            if (this._auditDynamicFilters[sField]) {
                sap.m.MessageToast.show(sField + " filter already added");
                return;
            }

            var sFullId = this.getView().createId("audit" + sField);

            var oLabel = new sap.m.Label({ text: sField + ":" })
                .addStyleClass("sapUiTinyMarginEnd");

            var oControl;
            if (bIsDate) {
                oControl = new sap.m.DateRangeSelection({
                    id: sFullId,
                    width: "220px",
                    displayFormat: "dd/MM/yyyy",
                    valueFormat: "dd/MM/yyyy",
                    change: this.onAuditFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            } else {
                oControl = new sap.m.Input({
                    id: sFullId,
                    width: "150px",
                    liveChange: this.onAuditFilter.bind(this)
                }).addStyleClass("sapUiTinyMarginEnd")
                    .data("field", sField);
            }

            this._auditDynamicFilters[sField] = oControl;

            var oFilterRows = this.byId("auditFilterRows");
            var aRows = oFilterRows.getItems();
            var oLastRow = aRows[aRows.length - 1];

            if (!oLastRow || oLastRow.getItems().length >= 8) {
                oLastRow = new sap.m.HBox({
                    alignItems: "Center",
                    class: "sapUiSmallMarginBottom"
                });
                oFilterRows.addItem(oLastRow);
            }

            oLastRow.addItem(oLabel);
            oLastRow.addItem(oControl);
        },

        onAuditFilter: function () {
            var that = this;
            var oModel = this.getView().getModel();
            var aBaseData = oModel.getData().audit || [];

            // Static filters
            var sBatchNo = (this.byId("auditBatchNo")?.getValue() || "").toLowerCase();
            var sCreatedBy = (this.byId("auditCreatedBy")?.getValue() || "").toLowerCase();
            var sModifiedBy = (this.byId("auditModifiedBy")?.getValue() || "").toLowerCase();
            var sCompCode = (this.byId("auditCompCode")?.getValue() || "").toLowerCase();

            // Date range filters for static fields
            var oCreatedRange = this.byId("auditCreatedDateRange");
            var dCreatedStart = oCreatedRange?.getDateValue();
            var dCreatedEnd = oCreatedRange?.getSecondDateValue();

            var oReleaseRange = this.byId("auditReleaseDateRange");
            var dReleaseStart = oReleaseRange?.getDateValue();
            var dReleaseEnd = oReleaseRange?.getSecondDateValue();

            var aFiltered = aBaseData.filter(function (oItem) {
                var bMatch = true;

                if (sBatchNo && !(oItem.batchNo || "").toLowerCase().includes(sBatchNo)) bMatch = false;
                if (sCreatedBy && !(oItem.createdBy || "").toLowerCase().includes(sCreatedBy)) bMatch = false;
                if (sModifiedBy && !(oItem.modifiedBy || "").toLowerCase().includes(sModifiedBy)) bMatch = false;
                if (sCompCode && !(oItem.compCode || "").toLowerCase().includes(sCompCode)) bMatch = false;

                // Created Date Range
                if (dCreatedStart && dCreatedEnd) {
                    var dVal = that._parseDate(oItem.createdDate || oItem.createdAt);
                    if (!dVal || dVal < dCreatedStart || dVal > dCreatedEnd) bMatch = false;
                }

                // Release Date Range
                if (dReleaseStart && dReleaseEnd) {
                    var dVal2 = that._parseDate(oItem.releaseDate);
                    if (!dVal2 || dVal2 < dReleaseStart || dVal2 > dReleaseEnd) bMatch = false;
                }

                // Dynamic filters
                Object.keys(that._auditDynamicFilters || {}).forEach(function (sField) {
                    var oCtrl = that._auditDynamicFilters[sField];
                    if (oCtrl instanceof sap.m.DateRangeSelection) {
                        var dStart = oCtrl.getDateValue();
                        var dEnd = oCtrl.getSecondDateValue();
                        if (dStart && dEnd) {
                            var dField = that._parseDate(oItem[sField]);
                            if (!dField || dField < dStart || dField > dEnd) bMatch = false;
                        }
                    } else if (oCtrl instanceof sap.m.Input) {
                        var sVal = (oCtrl.getValue() || "").toLowerCase();
                        if (sVal && !(oItem[sField] || "").toLowerCase().includes(sVal)) bMatch = false;
                    }
                });

                return bMatch;
            });

            this._createTable("audit", aFiltered);
        },


        onAuditFilterReset: function () {
            ["BatchNo", "CreatedBy", "ModifiedBy", "CompCode"].forEach(k => {
                var oInput = this.byId("audit" + k);
                if (oInput) oInput.setValue("");
            });

            ["CreatedDate", "ReleaseDate"].forEach(k => {
                var oDR = this.byId("audit" + k);
                if (oDR) {
                    oDR.setDateValue(null);
                    oDR.setSecondDateValue(null);
                }
            });

            var oFilterRows = this.byId("auditFilterRows");
            oFilterRows.destroyItems();
            this._auditDynamicFilters = {};

            this._createTable("audit", this.getView().getModel().getData().audit);
        },

        // helper
        _parseDate: function (sValue) {
            if (!sValue) return null;
            if (sValue instanceof Date) return new Date(sValue.getFullYear(), sValue.getMonth(), sValue.getDate());
            var d = new Date(sValue);
            return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
        },


        // ---------------- ACTIVITY FILTERS ----------------
        onActivityFilter: function () {
            var oModel = this.getView().getModel();
            var aBaseData = (this._filteredData && this._filteredData.activity)
                ? this._filteredData.activity
                : (oModel.getData().activity || []);

            var sPkgSite = this.byId("activityPkgSite").getValue().toLowerCase();
            var sCreatedBy = this.byId("activityCreatedBy").getValue().toLowerCase();
            var iDaysFromToday = this.byId("activityDaysFromToday").getValue();

            var that = this;

            // Last Activity Date Range
            var oLastRange = this.byId("activityLastActivityDateRange");
            var dLastStart = oLastRange.getDateValue();
            var dLastEnd = oLastRange.getSecondDateValue();

            // Today Date Range
            var oTodayRange = this.byId("activityTodayDateRange");
            var dTodayStart = oTodayRange.getDateValue();
            var dTodayEnd = oTodayRange.getSecondDateValue();

            var aFiltered = aBaseData.filter(function (oItem) {
                var bMatch = true;

                // Filter by Packaging Site
                if (sPkgSite && !(oItem.pkgSite || "").toLowerCase().includes(sPkgSite)) bMatch = false;

                // Filter by Created By/User
                if (sCreatedBy && !(oItem.createdBy || "").toLowerCase().includes(sCreatedBy)) bMatch = false;

                // Filter by Last Activity Date Range
                if (dLastStart && dLastEnd) {
                    var dVal = that._parseDate(oItem.lastActivityDate);
                    if (!dVal || dVal < dLastStart || dVal > dLastEnd) bMatch = false;
                }

                // Filter by Today Date Range
                if (dTodayStart && dTodayEnd) {
                    var dVal = that._parseDate(oItem.todayDate);
                    if (!dVal || dVal < dTodayStart || dVal > dTodayEnd) bMatch = false;
                }

                // Filter by Days From Today
                if (iDaysFromToday) {
                    var iVal = parseInt(iDaysFromToday, 10);
                    if (!isNaN(iVal) && oItem.daysFromToday !== iVal) bMatch = false;
                }

                return bMatch;
            });

            this._createTable("activity", aFiltered);
        },

        // Parse dd/MM/yyyy string to JS Date
        _parseDate: function (sValue) {
            if (!sValue) return null;
            if (sValue instanceof Date) return sValue;

            if (typeof sValue === "string") {
                var parts = sValue.split("/"); // dd/MM/yyyy
                if (parts.length === 3) {
                    return new Date(parts[2], parts[1] - 1, parts[0]);
                }
            }

            return new Date(sValue);
        },

        // Reset filters
        onActivityFilterReset: function () {
            this.byId("activityPkgSite").setValue("");
            this.byId("activityCreatedBy").setValue("");
            this.byId("activityLastActivityDateRange").setDateValue(null);
            this.byId("activityLastActivityDateRange").setSecondDateValue(null);
            this.byId("activityTodayDateRange").setDateValue(null);
            this.byId("activityTodayDateRange").setSecondDateValue(null);
            this.byId("activityDaysFromToday").setValue("");

            this._createTable("activity", this._filteredData.activity || []);
        }



    });
});