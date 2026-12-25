package dev.daybook.pocket;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Pure, deliberately conservative parser for an individual English INR credit alert. */
public final class CreditParser {
    private static Pattern rx(String regex) { return Pattern.compile(regex, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE); }
    private static final Pattern REJECT=rx("\\b(?:otp|pin|mpin|cvv|password|passcode|verification code|one[ -]time|debited|withdrawn|spent|failed|unsuccessful|pending|declined|cancelled|request(?:s|ed)?|collect|voucher|coupon|discount|scratch card|verification|invoice|bill|reminder|scheduled|autopay|offer|code|approval|instructions|application|awaiting|rejected|debit|withdrawal|paid to|sent to|successful payment to|due|mandate|debit alert|reversed|reversal|processing|will be|would be|to be|can be|may be|expected|cashback offer|up to|upto|win|won|click|claim|eligible|reward points|loan offer|credited shortly|could not|not (?:yet )?(?:received|credited)|not successful)\\b|https?://|www\\.");
    private static final Pattern CREDIT=rx("\\b(?:credited|received|deposited|credit(?:ed)? alert|credit of|money received|credit txn|sent you)\\b|\\bcr(?:\\.|\\s+)(?:to|in)\\b");
    private static final Pattern MONEY=rx("(?:₹|\\b(?:rs\\.?|inr|rupees)\\s*[:.]?)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)(?![0-9]|\\.[0-9])");
    private static final Pattern FORMAT=rx("(?:[0-9]{1,10}|[0-9]{1,2}(?:,[0-9]{2})*,[0-9]{3}|[0-9]{1,3}(?:,[0-9]{3})+)(?:\\.[0-9]{1,2})?");
    private static final Pattern BALANCE=rx("\\b(?:avail(?:able)?\\.?\\s*)?(?:bal(?:ance)?|limit|outstanding|total|charges|fee)\\b[\\s.:=\\-]*$");
    private static final Pattern REF=rx("\\b(?:upi\\s*)?(?:ref(?:erence)?(?:\\s*(?:no\\.?|num(?:ber)?|id))?|utr|rrn|txn\\s*(?:no\\.?|id)|transaction\\s*id|upi\\s*id)\\s*[:#./-]*\\s*([a-z0-9]{8,38})\\b|\\bupi[/ ]([0-9]{10,16})\\b");
    private static final Pattern SENDER=rx("(?:\\bfrom\\s+(?:vpa\\s*[:\\-]?\\s*)?|\\bby\\s+)([\\p{L}][\\p{L} .'-]{1,50}?)(?=\\s+(?:on|using|via|to|in|for|txn|utr|upi|with|ref|at|a/c|avl|avail|has|rs|inr)\\b|\\s*[-,.:();/@\\d]|$)");
    private static final Pattern SENT=rx("^([\\p{L}][\\p{L} .'-]{1,38}?)\\s+(?:has )?sent you\\b");
    private static final Pattern GENERIC=rx("^(?:upi|imt|vpa|neft|imps|rtgs|bank|your|acct|account|a|you|the|ac|a c|transfer|payment|upi transfer|bank transfer|refund|sender|customer|rs|inr|rupees|phonepe|paytm|bhim|google pay)$");
    private CreditParser() {}

    public static final class Result {
        public final long amount;
        public final String name;
        private final String ref, fingerprint;
        Result(long amount,String name,String ref,String original) {
            this.amount=amount;
            this.name=name;
            this.ref=ref;
            this.fingerprint=original;
        }
        // A reference survives cross-channel reposts. With no reference use a short replay window.
        public String key(long at) {
            String raw=ref.isEmpty()?("text|"+fingerprint.toLowerCase(Locale.ROOT)+"|"+(at/120000L)):("ref|"+ref+"|"+amount);
            try {
                byte[] data=MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
                StringBuilder out=new StringBuilder();
                for(byte b:data)out.append(String.format(Locale.ROOT,"%02x",b&255));
                return out.toString();
            } catch (Exception ex) { throw new IllegalStateException(ex); }
        }
    }
    public static Result parse(String text) {
        if(text==null||text.length()<5||text.length()>2500)return null;
        String s=text.replace('\u00a0',' ').replace('\u202f',' ').replaceAll("[\\u200b-\\u200f\\u2060\\ufeff]","").replaceAll("\\s+"," ").trim();
        if(REJECT.matcher(s).find()||!CREDIT.matcher(s).find())return null;
        Matcher m=MONEY.matcher(s); long amount=0;
        while(m.find()){
            if(BALANCE.matcher(s.substring(Math.max(0,m.start()-30),m.start())).find())continue;
            String v=m.group(1);
            if(v.endsWith(",") && (m.end()==s.length()||!Character.isDigit(s.charAt(m.end()))))v=v.substring(0,v.length()-1);
            if(v.length()>19||amount!=0||!FORMAT.matcher(v).matches())return null;
            try{amount=new BigDecimal(v.replace(",","")).movePointRight(2).longValueExact();}
            catch(ArithmeticException|NumberFormatException ex){return null;}
            if(amount<=0||amount>999999999999L)return null;
        }
        if(amount<=0)return null;
        String ref="",name="";
        Matcher reference=REF.matcher(s);
        if(reference.find()){
            String r=reference.group(1)!=null?reference.group(1):reference.group(2);
            if(r.matches(".*[0-9].*"))ref=r.toUpperCase(Locale.ROOT);
        }
        for(Pattern pattern:new Pattern[]{SENDER,SENT}){
            Matcher sender=pattern.matcher(s);
            if(sender.find()){
                String candidate=sender.group(1).trim();
                if(candidate.length()>1&&!GENERIC.matcher(candidate).matches()){name=candidate;break;}
            }
        }
        return new Result(amount,name,ref,s);
    }
}
