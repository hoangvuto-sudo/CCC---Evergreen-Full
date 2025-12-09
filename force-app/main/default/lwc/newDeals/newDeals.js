/**
 * @author Hoang Long Vu To
 * @date November 24, 2025
 * @description LWC component to create up to 5 Deal records from Contact layout using lightning-record-form
 */
import { LightningElement, api, track, wire } from "lwc";
import { ShowToastEvent } from "lightning/platformShowToastEvent";
import { NavigationMixin } from "lightning/navigation";
import { createRecord, getRecord } from "lightning/uiRecordApi";

import DEAL_OBJECT from "@salesforce/schema/practifi__Deal__c";
import CONTACT_ACCOUNT_FIELD from "@salesforce/schema/Contact.AccountId";

export default class NewDeals extends NavigationMixin(LightningElement) {
  @api recordId;
  @track dealRecords = [];
  @track isLoading = false;
  @track recordsCreated = 0;
  @track totalRecordsToCreate = 0;
  @track accountId;

  dealObjectApiName = DEAL_OBJECT.objectApiName;

  @wire(getRecord, { recordId: '$recordId', fields: [CONTACT_ACCOUNT_FIELD] })
  wiredContact({ error, data }) {
    if (data) {
      this.accountId = data.fields.AccountId.value;
    } else if (error) {
      console.error('Error fetching contact record:', error);
    }
  }

  dealFields = [
    "Name",
    "practifi__AUM__c",
    "Source__c",
    "practifi__Stage__c",
    "practifi__Person__c",
    "practifi__Entity__c"
  ];

  connectedCallback() {
    this.initializeDealRecords();
  }

  handleNavigateToRecord(event) {
    const recordId = event.target.dataset.recordId;
    if (recordId) {
      this[NavigationMixin.Navigate]({
        type: "standard__recordPage",
        attributes: {
          recordId: recordId,
          objectApiName: this.dealObjectApiName,
          actionName: "view"
        }
      });
    }
  }

  initializeDealRecords() {
    this.dealRecords = [];
    for (let i = 1; i <= 5; i++) {
      this.dealRecords.push({
        id: i,
        isVisible: i === 1, // Only show first form initially
        isCreated: false,
        hasError: false,
        createdRecordId: null
      });
    }
  }

  handleReset() {
    this.dealRecords = [];
    this.recordsCreated = 0;
    this.totalRecordsToCreate = 0;
    this.isLoading = false;
    this.initializeDealRecords();
  }

  async handleSaveDeals() {
    this.isLoading = true;
    this.recordsCreated = 0;

    try {
      // Get all visible deal forms
      const dealForms = this.template.querySelectorAll(
        "lightning-record-edit-form"
      );
      const recordsToSave = [];

      // Extract data from each form and validate all deals
      const validationErrors = [];

      dealForms.forEach((form) => {
        const recordIndex = parseInt(form.dataset.recordIndex, 10);
        const dealRecord = this.dealRecords[recordIndex - 1];

        if (dealRecord && dealRecord.isVisible && !dealRecord.isCreated) {
          const fields = {};
          const inputFields = form.querySelectorAll("lightning-input-field");

          inputFields.forEach((field) => {
            const fieldName = field.fieldName;
            const fieldValue = field.value;

            if (fieldValue) {
              fields[fieldName] = fieldValue;
            }
          });

          if (this.recordId) {
            fields.practifi__Person__c = this.recordId;
          }

          if (this.accountId) {
            fields.practifi__Entity__c = this.accountId;
          }

          // Check required fields
          const requiredFields = ["Name", "practifi__Stage__c"];
          if (this.isStandaloneMode) {
            requiredFields.push("practifi__Person__c", "practifi__Entity__c");
          }
          const missingFields = requiredFields.filter(
            (fieldName) => !fields[fieldName]
          );

          if (missingFields.length > 0) {
            validationErrors.push(
              `Deal ${recordIndex}: Missing required fields`
            );
          } else {
            recordsToSave.push({
              index: recordIndex,
              fields: fields
            });
          }
        }
      });

      if (validationErrors.length > 0) {
        this.showToast(
          "Validation Error",
          "Please complete all required fields for all deals before saving.",
          "error"
        );
        this.isLoading = false;
        return;
      }

      if (recordsToSave.length === 0) {
        this.showToast(
          "No Changes",
          "All visible deals have already been created.",
          "info"
        );
        this.isLoading = false;
        return;
      }

      const createPromises = recordsToSave.map((record) =>
        this.createDealRecord(record)
      );
      const results = await Promise.all(createPromises);

      const successfulSaves = results.filter((result) => result.success);
      const failedSaves = results.filter((result) => !result.success);
      results.forEach((result) => {
        if (result.success) {
          this.dealRecords[result.index - 1].isCreated = true;
          this.dealRecords[result.index - 1].hasError = false;
          this.dealRecords[result.index - 1].createdRecordId = result.id;
          this.recordsCreated++;
        } else {
          this.dealRecords[result.index - 1].hasError = true;
          this.dealRecords[result.index - 1].isCreated = false;
          this.dealRecords[result.index - 1].createdRecordId = null;
        }
      });

      if (successfulSaves.length > 0 && failedSaves.length === 0) {
        this.showToast(
          "Success",
          `${successfulSaves.length} deal record${successfulSaves.length > 1 ? "s" : ""} created successfully.`,
          "success"
        );
      } else if (successfulSaves.length > 0 && failedSaves.length > 0) {
        this.showToast(
          "Partial Success",
          `${successfulSaves.length} deal record${successfulSaves.length > 1 ? "s" : ""} created successfully. ${failedSaves.length} record${failedSaves.length > 1 ? "s" : ""} failed to create. Please review the error indicators below.`,
          "warning"
        );
      } else if (failedSaves.length > 0) {
        this.showToast(
          "Save Failed",
          `Unable to create ${failedSaves.length} deal record${failedSaves.length > 1 ? "s" : ""}. Please check the field values and try again.`,
          "error"
        );
      }
    } catch {
      this.showToast(
        "System Error",
        "An unexpected error occurred while saving deal records. Please try again or contact your administrator.",
        "error"
      );
    } finally {
      this.isLoading = false;
    }
  }

  async createDealRecord(recordData) {
    try {
      const recordInput = {
        apiName: this.dealObjectApiName,
        fields: recordData.fields
      };

      const result = await createRecord(recordInput);

      return {
        success: true,
        id: result.id,
        index: recordData.index
      };
    } catch (error) {
      console.error("Error creating deal record:", error);
      return {
        success: false,
        error: error.body?.message || error.message,
        index: recordData.index
      };
    }
  }

  handleAddAnother() {
    for (let i = 0; i < 5; i++) {
      if (!this.dealRecords[i].isVisible && !this.dealRecords[i].isCreated) {
        this.dealRecords[i].isVisible = true;
        break;
      }
    }
  }

  handleRemoveDeal(event) {
    const recordIndex = parseInt(event.target.dataset.recordIndex, 10);
    const dealToRemove = this.dealRecords[recordIndex - 1];

    if (dealToRemove && !dealToRemove.isCreated) {
      this.dealRecords[recordIndex - 1].isVisible = false;
      this.dealRecords[recordIndex - 1].hasError = false;
    }
  }

  showToast(title, message, variant) {
    const event = new ShowToastEvent({
      title,
      message,
      variant
    });
    this.dispatchEvent(event);
  }

  get showSaveFooter() {
    const visibleRecords = this.dealRecords.filter(
      (record) => record.isVisible
    );
    const hasVisibleRecords = visibleRecords.length > 0;
    const allCreated = visibleRecords.every((record) => record.isCreated);

    return hasVisibleRecords && !allCreated;
  }

  get isSaveDisabled() {
    return this.isLoading;
  }

  get canAddAnother() {
    const visibleRecords = this.dealRecords.filter(
      (record) => record.isVisible
    );
    const visibleCount = visibleRecords.length;
    const allCreated = visibleRecords.every((record) => record.isCreated);

    return visibleCount < 5 && !this.isLoading && !allCreated;
  }

  get visibleDealRecords() {
    const visibleRecords = this.dealRecords.filter(
      (record) => record.isVisible
    );
    const visibleCount = visibleRecords.length;

    return visibleRecords.map((record) => ({
      ...record,
      showRemoveButton: visibleCount > 1 && !record.isCreated
    }));
  }

  get isStandaloneMode() {
    return !this.recordId;
  }
}
