const campaigns = JSON.stringify([{ campaignId: "12345", campaign: "core", name: "Saved" }]);

function selectBackup(data) {
  const backup = { app: "drunagor-helper", version: 1, createdAt: "2026-12-30T14:05:00.000Z", data };
  cy.get("#backup-file").selectFile(
    { contents: Cypress.Buffer.from(JSON.stringify(backup)), fileName: "backup.json" },
    { force: true }
  );
}

function storage(key) {
  return cy.window().then((win) => win.localStorage.getItem(key));
}

describe("backup", () => {
  beforeEach(() => {
    cy.visit("./configuration");
    // Set after load, so a reload can't bring these values back.
    cy.window().then((win) => {
      win.localStorage.setItem("CampaignStore.campaigns", campaigns.replace("Saved", "Local"));
      win.localStorage.setItem("PartyStore.stale", "x");
      win.localStorage.setItem("other-site", "untouched");
    });
  });

  it("exports only the data of this app to a file", () => {
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("download");
      cy.spy(win.URL, "createObjectURL").as("createObjectURL");
    });
    cy.get("#backup-export").click();

    cy.get("@download").then((stub) => {
      expect(stub.firstCall.thisValue.download).to.match(/^drunagor-helper-backup-\d{4}-\d{2}-\d{2}-\d{6}\.json$/);
    });
    cy.get("@createObjectURL")
      .then((spy) => spy.firstCall.args[0].text())
      .then((text) => {
        const { data } = JSON.parse(text);
        expect(data["CampaignStore.campaigns"]).to.contain("Local");
        expect(data).to.have.property("ContentStore.enabled");
        expect(data).not.to.have.property("other-site");
      });
  });

  it("restores an exported file", () => {
    cy.window().then((win) => cy.spy(win.HTMLAnchorElement.prototype, "click").as("download"));
    cy.get("#backup-export").click();
    cy.get("@download").then((spy) => {
      const path = `${Cypress.config("downloadsFolder")}/${spy.firstCall.thisValue.download}`;
      cy.readFile(path); // waits for the download to finish
      cy.window().then((win) => win.localStorage.setItem("CampaignStore.campaigns", "[]"));
      cy.get("#backup-file").selectFile(path, { force: true });
    });
    cy.contains("button", "Replace").click();
    cy.window().should((win) => {
      expect(win.localStorage.getItem("CampaignStore.campaigns")).to.contain("Local");
    });
  });

  it("replaces all app data after confirmation", () => {
    selectBackup({
      "CampaignStore.campaigns": campaigns,
      "LanguageStore.enabled": "de_DE",
      "other-site": "overwritten",
    });
    cy.contains("button", "Replace").click();

    cy.contains("Sprache");
    storage("CampaignStore.campaigns").should("equal", campaigns);
    storage("PartyStore.stale").should("equal", null);
    storage("other-site").should("equal", "untouched");
    cy.visit("./campaign");
    cy.get("#campaigns").should("contain", "Saved").and("not.contain", "Local");
  });

  it("keeps local data when cancelled and can pick the same file again", () => {
    selectBackup({ "CampaignStore.campaigns": campaigns });
    cy.contains("button", "Cancel").click();
    cy.contains("button", "Replace").should("not.exist");
    storage("CampaignStore.campaigns").should("contain", "Local");
    selectBackup({ "CampaignStore.campaigns": campaigns });
    cy.contains("button", "Replace").should("be.visible");
  });

  it("rejects an invalid backup", () => {
    selectBackup({ "CampaignStore.campaigns": "{}" });
    cy.contains("not a valid backup");
    storage("CampaignStore.campaigns").should("contain", "Local");
  });
});
