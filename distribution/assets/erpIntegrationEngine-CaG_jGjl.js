import{Ot as e,pt as t}from"./shared-core-D-nDJw-K.js";function n(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&apos;`)}function r(e){return e.replace(/-/g,``).slice(0,8)}function i(e,t=`Sharma Distributors`){let i=e.filter(e=>e.status!==`CANCELLED`).map(e=>{let t=r(e.invoiceDate),i=n(e.retailerName),a=n(e.invoiceNumber),o=[];return e.supplyType===`INTRA_STATE`?(e.totalCgst>0&&o.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output CGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.totalCgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`),e.totalSgst>0&&o.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output SGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.totalSgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`)):e.totalIgst>0&&o.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output IGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.totalIgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`),e.totalCess>0&&o.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output GST Cess</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.totalCess.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`),e.roundOff!==0&&o.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Round Off</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${e.roundOff<0?`Yes`:`No`}</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.roundOff.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`),`
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <DATE>${t}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${a}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${i}</PARTYLEDGERNAME>
            <PARTYGSTIN>${n(e.retailerGstin??``)}</PARTYGSTIN>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${i}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${e.grandTotal.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>GST Sales</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.totalTaxableValue.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>${o.join(``)}
          </VOUCHER>
        </TALLYMESSAGE>`}).join(`
`);return`<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${n(t)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${i}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`}function a(e,t,i=`Sharma Distributors`){let a=e.filter(e=>e.reconciliationStatus!==`PENDING_RECONCILIATION`&&e.reconciliationStatus!==`REVERSED`).map(e=>{let i=n(t.find(t=>t.id===e.retailerId)?.name??e.retailerId),a=e.mode===`CASH`?`Cash`:`Bank Account`;return`
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Receipt" ACTION="Create">
            <DATE>${r(e.date)}</DATE>
            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${n(e.receiptNumber)}</VOUCHERNUMBER>
            <NARRATION>${n(`${e.mode} Ref: ${e.referenceNo}`)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${a}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${e.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${i}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`}).join(`
`);return`<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES><SVCURRENTCOMPANY>${n(i)}</SVCURRENTCOMPANY></STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${a}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`}var o=[{entity:`INVOICE`,sourceField:`invoiceNumber`,sapB1Field:`NumAtCard`,sapS4Field:`AccountingDocument`},{entity:`INVOICE`,sourceField:`retailerId`,sapB1Field:`CardCode`,sapS4Field:`Customer`},{entity:`INVOICE`,sourceField:`invoiceDate`,sapB1Field:`DocDate`,sapS4Field:`BillingDocumentDate`},{entity:`INVOICE`,sourceField:`grandTotal`,sapB1Field:`DocTotal`,sapS4Field:`TotalNetAmount`},{entity:`CUSTOMER`,sourceField:`gstin`,sapB1Field:`FederalTaxID`,sapS4Field:`TaxNumber3`},{entity:`PRODUCT`,sourceField:`skuCode`,sapB1Field:`ItemCode`,sapS4Field:`Material`}];function s(t,n){return n===`SAP_B1`?{adapter:`SAP_BUSINESS_ONE_SERVICE_LAYER_V2`,liveConnected:!1,documents:t.map(t=>({CardCode:t.retailerId,CardName:t.retailerName,NumAtCard:t.invoiceNumber,DocDate:t.invoiceDate,DocDueDate:t.dueDate,DocCurrency:`INR`,DocTotal:t.grandTotal,TaxTotal:e([t.totalCgst,t.totalSgst,t.totalIgst,t.totalCess]),DocumentLines:t.lines.map(e=>({ItemCode:e.skuId,Quantity:e.qty,UnitPrice:e.unitPrice,DiscountPercent:e.discountPercent,TaxCode:t.supplyType===`INTRA_STATE`?`GST${e.gstRate}_INTRA`:`IGST${e.gstRate}`}))}))}:{adapter:`SAP_S4HANA_ODATA_V4`,liveConnected:!1,A_BillingDocument:t.map(t=>({BillingDocument:t.invoiceNumber,SoldToParty:t.retailerId,BillingDocumentDate:t.invoiceDate,TransactionCurrency:`INR`,TotalNetAmount:t.totalTaxableValue,TotalTaxAmount:e([t.totalCgst,t.totalSgst,t.totalIgst,t.totalCess]),TotalGrossAmount:t.grandTotal}))}}function c(e,t,n){return{Version:`1.1`,TranDtls:{TaxSch:`GST`,SupTyp:e.retailerGstin?`B2B`:`B2C`,IgstOnIntra:`N`},DocDtls:{Typ:`INV`,No:e.invoiceNumber,Dt:e.invoiceDate.split(`-`).reverse().join(`/`)},SellerDtls:{Gstin:t,LglNm:n,Stcd:e.sellerStateCode},BuyerDtls:{Gstin:e.retailerGstin??`URP`,LglNm:e.retailerName,Pos:e.buyerStateCode,Stcd:e.buyerStateCode},ValDtls:{AssVal:e.totalTaxableValue,CgstVal:e.totalCgst,SgstVal:e.totalSgst,IgstVal:e.totalIgst,CesVal:e.totalCess,RndOffAmt:e.roundOff,TotInvVal:e.grandTotal}}}function l(e,n){let r=[],i=new Set;for(let n of e){i.has(n.invoiceNumber)&&r.push(`Duplicate invoice number detected: ${n.invoiceNumber}`),i.add(n.invoiceNumber),n.retailerGstin&&!t(n.retailerGstin)&&r.push(`Invalid buyer GSTIN on ${n.invoiceNumber}: ${n.retailerGstin}`);let e=Number((n.totalTaxableValue+n.totalCgst+n.totalSgst+n.totalIgst+n.totalCess+n.roundOff).toFixed(2));Math.abs(e-n.grandTotal)>.02&&r.push(`Unbalanced voucher on ${n.invoiceNumber}: sum ${e} != grandTotal ${n.grandTotal}`)}for(let e of n)(!e.hsnCode||e.hsnCode.length<4)&&r.push(`SKU ${e.skuCode} is missing a valid 4+ digit HSN code.`);return{valid:r.length===0,errors:r}}export{r as a,l as c,n as i,c as n,a as o,s as r,i as s,o as t};